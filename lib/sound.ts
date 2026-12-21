"use client";

/**
 * Âm thanh của 成语之洋 — TỰ TẠO bằng Web Audio API (không cần file, không tải gì thêm).
 * - Nếu có file public/sounds/<tên>.mp3 thì ưu tiên dùng file thật cho hiệu ứng cùng tên.
 * - Chỉ phát sau khi người dùng đã tương tác (chính sách trình duyệt) và khi bật âm thanh.
 *
 * Gồm 2 phần:
 *  1) Hiệu ứng (playSound): quăng câu vút gió, mồi rơi tõm, cá cắn câu, guồng quay, đứt dây, sóng vỗ, sấm, cầu vồng…
 *  2) Không khí (setAmbience): tiếng biển, gió, mưa, chim/hải âu, tiếng chèo lướt sóng khi thuyền đi.
 */
export type SoundName =
  | "swim"
  | "cast"
  | "bite"
  | "reel"
  | "reveal"
  | "plop"
  | "splash"
  | "snap"
  | "escape"
  | "thunder"
  | "rainbow"
  | "catch"
  | "legend"
  | "tick"
  | "dolphin"
  | "gull";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let unlocked = false;
let wavesNode: { stop: () => void } | null = null;
const files = new Map<string, HTMLAudioElement | null>();

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  return ctx;
}

/** Thử nạp sẵn file thật (nếu nhóm đã thả vào public/sounds) */
async function probe(name: string) {
  if (files.has(name)) return files.get(name);
  files.set(name, null);
  try {
    const r = await fetch(`/sounds/${name}.mp3`, { method: "HEAD" });
    if (r.ok && (r.headers.get("content-type") || "").startsWith("audio")) {
      const a = new Audio(`/sounds/${name}.mp3`);
      a.preload = "auto";
      files.set(name, a);
      return a;
    }
  } catch {}
  return null;
}

export function preloadSounds() {
  ["waves", "swim", "cast", "bite", "reel", "reveal"].forEach((n) => void probe(n));
}

/* ------------------------------ nguồn nhiễu ------------------------------ */
const bufs = new Map<string, AudioBuffer>();
function noise(c: AudioContext, kind: "brown" | "white" | "pink", seconds: number) {
  const key = `${kind}${seconds}`;
  const hit = bufs.get(key);
  if (hit) return hit;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  let b0 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "white") d[i] = w;
    else if (kind === "brown") {
      last = (last + 0.02 * w) / 1.02; // nhiễu nâu: êm như sóng
      d[i] = last * 3.5;
    } else {
      b0 = 0.997 * b0 + w * 0.029591;
      b1 = 0.985 * b1 + w * 0.032534;
      b2 = 0.95 * b2 + w * 0.048056;
      d[i] = (b0 + b1 + b2 + w * 0.05) * 0.9;
    }
  }
  bufs.set(key, buf);
  return buf;
}

/* ------------------------------ hiệu ứng ------------------------------ */
function synth(name: SoundName) {
  const c = getCtx();
  if (!c || !master) return;
  const t = c.currentTime;
  const out = master;
  const tone = (freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.25, endFreq?: number) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t + start);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + start + dur);
    g.gain.setValueAtTime(0.0001, t + start);
    g.gain.exponentialRampToValueAtTime(vol, t + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
    o.connect(g).connect(out);
    o.start(t + start);
    o.stop(t + start + dur + 0.05);
  };
  const burst = (start: number, dur: number, type: BiquadFilterType, from: number, to: number, vol = 0.5, kind: "white" | "brown" | "pink" = "white", attack = 0.3) => {
    const src = c.createBufferSource();
    src.buffer = noise(c, kind, Math.max(1, Math.ceil(dur)));
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(from, t + start);
    f.frequency.exponentialRampToValueAtTime(to, t + start + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t + start);
    g.gain.exponentialRampToValueAtTime(vol, t + start + dur * attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t + start);
    src.stop(t + start + dur + 0.05);
  };
  switch (name) {
    case "swim": // bọt nước lách tách
      [0, 0.08, 0.17].forEach((s, i) => tone(500 + i * 180, s, 0.09, "sine", 0.12, 1200 + i * 200));
      break;
    case "cast": // vút! cần quất qua gió + dây cước rít ra khỏi guồng
      burst(0, 0.5, "bandpass", 400, 3600, 0.7, "white", 0.55);
      burst(0.18, 0.4, "bandpass", 3000, 900, 0.35, "white", 0.2);
      for (let i = 0; i < 14; i++) tone(2200 - i * 60, 0.25 + i * 0.035, 0.025, "square", 0.025);
      break;
    case "plop": // mồi rơi tõm xuống nước
      tone(320, 0, 0.18, "sine", 0.35, 90);
      burst(0.02, 0.25, "lowpass", 1800, 300, 0.25);
      break;
    case "bite": // cá giật phao: lụp bụp + dây căng
      tone(240, 0, 0.12, "sine", 0.4, 120);
      tone(260, 0.16, 0.12, "sine", 0.4, 110);
      burst(0.05, 0.3, "bandpass", 900, 300, 0.35);
      tone(880, 0.32, 0.14, "triangle", 0.25, 1320);
      break;
    case "reel": // giật cần: guồng quay tạch tạch
      for (let i = 0; i < 10; i++) tone(1400 + (i % 2) * 200, i * 0.05, 0.025, "square", 0.06);
      burst(0, 0.25, "highpass", 2000, 5000, 0.2);
      break;
    case "tick": // từng nấc guồng khi đang kéo
      tone(1500 + Math.random() * 300, 0, 0.02, "square", 0.04);
      break;
    case "snap": // phựt! đứt dây
      tone(640, 0, 0.5, "sawtooth", 0.25, 70);
      burst(0, 0.15, "highpass", 3000, 6000, 0.4);
      break;
    case "escape": // cá chạy mất
      tone(520, 0, 0.18, "triangle", 0.18, 330);
      tone(330, 0.18, 0.25, "triangle", 0.16, 220);
      break;
    case "splash": // cá nhảy khỏi mặt nước / sóng vỗ mạnh
      burst(0, 0.6, "lowpass", 3500, 400, 0.55, "white", 0.08);
      tone(200, 0.02, 0.2, "sine", 0.2, 70);
      break;
    case "thunder": {
      // tiếng nổ gần + rền dài
      burst(0, 0.25, "highpass", 1200, 300, 0.5, "white", 0.05);
      burst(0.1, 3.2, "lowpass", 420, 60, 0.9, "brown", 0.12);
      break;
    }
    case "rainbow": // chuông lấp lánh đi lên
      [784, 988, 1175, 1319, 1568, 1976].forEach((f, i) => tone(f, i * 0.12, 1.1, "triangle", 0.12));
      break;
    case "dolphin": // cá heo líu lo
      tone(1800, 0, 0.18, "sine", 0.12, 3600);
      tone(3200, 0.2, 0.14, "sine", 0.1, 2200);
      for (let i = 0; i < 5; i++) tone(4000, 0.4 + i * 0.03, 0.01, "square", 0.04);
      break;
    case "gull": // hải âu kêu
      [0, 0.28].forEach((s) => {
        tone(1900, s, 0.22, "sawtooth", 0.05, 1100);
        tone(1950, s, 0.22, "triangle", 0.06, 1150);
      });
      break;
    case "catch": // câu được: kèn mừng
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.45, "triangle", 0.16));
      tone(1047, 0.45, 0.6, "sine", 0.12);
      break;
    case "legend": // cá huyền thoại: hợp âm lấp lánh dài
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.09, 1.2, "triangle", 0.14));
      [2637, 3136, 3520].forEach((f, i) => tone(f, 0.7 + i * 0.12, 0.8, "sine", 0.06));
      break;
    case "reveal": // khung thành ngữ hiện ra
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.5, "sine", 0.18));
      break;
  }
}

export function playSound(name: SoundName) {
  if (!enabled || !unlocked) return;
  const f = files.get(name);
  if (f) {
    const a = f.cloneNode(true) as HTMLAudioElement;
    a.volume = 0.7;
    void a.play().catch(() => {});
    return;
  }
  synth(name);
}

/* ------------------------------ sóng nền toàn web ------------------------------ */
function startWaves() {
  if (wavesNode || !enabled || !unlocked) return;
  const f = files.get("waves");
  if (f) {
    f.loop = true;
    f.volume = 0.35;
    void f.play().catch(() => {});
    wavesNode = { stop: () => f.pause() };
    return;
  }
  const c = getCtx();
  if (!c || !master) return;
  const src = c.createBufferSource();
  src.buffer = noise(c, "brown", 6);
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 500;
  const g = c.createGain();
  g.gain.value = 0.12;
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 0.12;
  lfoGain.gain.value = 0.08;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(lp).connect(g).connect(master);
  src.start();
  lfo.start();
  wavesNode = {
    stop: () => {
      try {
        src.stop();
        lfo.stop();
      } catch {}
    },
  };
}

/* ------------------------------ không khí game ------------------------------ */
export interface Ambience {
  /** clear | cloudy | rain | storm | snow | fog */
  weather: string;
  night: boolean;
  /** thuyền đang chèo */
  rowing: boolean;
  /** game đang hiển thị */
  active: boolean;
}
type Layer = { gain: GainNode; stop: () => void };
let layers: Record<"sea" | "wind" | "rain" | "row", Layer> | null = null;
let amb: Ambience = { weather: "clear", night: false, rowing: false, active: false };
let birdTimer: ReturnType<typeof setTimeout> | null = null;
let dropTimer: ReturnType<typeof setInterval> | null = null;

function loopLayer(c: AudioContext, kind: "brown" | "white" | "pink", filters: BiquadFilterNode[], lfoHz = 0, lfoDepth = 0, lfoTarget?: "gain" | "freq"): Layer {
  const src = c.createBufferSource();
  src.buffer = noise(c, kind, 8);
  src.loop = true;
  const g = c.createGain();
  g.gain.value = 0;
  let node: AudioNode = src;
  for (const f of filters) node = node.connect(f);
  const vol = c.createGain();
  vol.gain.value = 1;
  node.connect(vol).connect(g).connect(master!);
  let lfo: OscillatorNode | null = null;
  if (lfoHz) {
    lfo = c.createOscillator();
    lfo.frequency.value = lfoHz;
    const d = c.createGain();
    d.gain.value = lfoDepth;
    lfo.connect(d).connect(lfoTarget === "freq" ? filters[0].frequency : vol.gain);
    lfo.start();
  }
  src.start();
  return {
    gain: g,
    stop: () => {
      try {
        src.stop();
        lfo?.stop();
      } catch {}
    },
  };
}
function filt(c: AudioContext, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function buildLayers() {
  const c = getCtx();
  if (!c || !master || layers) return;
  layers = {
    sea: loopLayer(c, "brown", [filt(c, "lowpass", 700)], 0.11, 0.5, "gain"),
    wind: loopLayer(c, "white", [filt(c, "bandpass", 600, 0.9)], 0.07, 380, "freq"),
    rain: loopLayer(c, "pink", [filt(c, "highpass", 900), filt(c, "lowpass", 7000)]),
    row: loopLayer(c, "pink", [filt(c, "bandpass", 1100, 1.1)], 1.3, 0.9, "gain"),
  };
}

const WIND: Record<string, number> = { clear: 0.02, cloudy: 0.05, rain: 0.06, storm: 0.16, snow: 0.07, fog: 0.035 };
const RAIN: Record<string, number> = { rain: 0.1, storm: 0.2 };
const SEA: Record<string, number> = { clear: 0.16, cloudy: 0.18, rain: 0.2, storm: 0.32, snow: 0.15, fog: 0.15 };

function applyAmbience() {
  const c = getCtx();
  const on = enabled && unlocked && amb.active;
  if (!c || !master) return;
  if (on) buildLayers();
  if (!layers) return;
  const t = c.currentTime;
  const set = (l: Layer, v: number) => l.gain.gain.setTargetAtTime(on ? v : 0, t, 0.6);
  set(layers.sea, SEA[amb.weather] ?? 0.16);
  set(layers.wind, WIND[amb.weather] ?? 0.03);
  set(layers.rain, RAIN[amb.weather] ?? 0);
  layers.row.gain.gain.setTargetAtTime(on && amb.rowing ? 0.16 : 0, t, 0.25);

  // chim / hải âu khi trời quang ban ngày
  if (birdTimer) clearTimeout(birdTimer);
  birdTimer = null;
  if (on && !amb.night && (amb.weather === "clear" || amb.weather === "cloudy")) {
    const next = () => {
      birdTimer = setTimeout(() => {
        if (Math.random() < 0.6) playSound("gull");
        else {
          const cc = getCtx();
          if (cc && master) {
            const tt = cc.currentTime;
            for (let i = 0; i < 3; i++) {
              const o = cc.createOscillator();
              const g = cc.createGain();
              o.frequency.setValueAtTime(3200 + Math.random() * 600, tt + i * 0.12);
              o.frequency.exponentialRampToValueAtTime(4600, tt + i * 0.12 + 0.07);
              g.gain.setValueAtTime(0.0001, tt + i * 0.12);
              g.gain.exponentialRampToValueAtTime(0.05, tt + i * 0.12 + 0.01);
              g.gain.exponentialRampToValueAtTime(0.0001, tt + i * 0.12 + 0.08);
              o.connect(g).connect(master);
              o.start(tt + i * 0.12);
              o.stop(tt + i * 0.12 + 0.1);
            }
          }
        }
        next();
      }, 5000 + Math.random() * 9000);
    };
    next();
  }
  // giọt mưa lộp độp trên mạn thuyền
  if (dropTimer) clearInterval(dropTimer);
  dropTimer = null;
  if (on && (amb.weather === "rain" || amb.weather === "storm")) {
    dropTimer = setInterval(() => {
      const cc = getCtx();
      if (!cc || !master) return;
      const n = amb.weather === "storm" ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const tt = cc.currentTime + Math.random() * 0.2;
        const o = cc.createOscillator();
        const g = cc.createGain();
        o.frequency.setValueAtTime(1800 + Math.random() * 2500, tt);
        o.frequency.exponentialRampToValueAtTime(400, tt + 0.03);
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(0.025, tt + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.04);
        o.connect(g).connect(master);
        o.start(tt);
        o.stop(tt + 0.05);
      }
    }, 220);
  }
}

/** Cập nhật không khí âm thanh của game (gọi khi thời tiết / trạng thái chèo thay đổi) */
export function setAmbience(a: Partial<Ambience>) {
  const next = { ...amb, ...a };
  const changed = next.weather !== amb.weather || next.night !== amb.night || next.active !== amb.active;
  const rowChanged = next.rowing !== amb.rowing;
  amb = next;
  if (changed) applyAmbience();
  else if (rowChanged && layers) {
    const c = getCtx();
    if (c) layers.row.gain.gain.setTargetAtTime(enabled && unlocked && amb.active && amb.rowing ? 0.16 : 0, c.currentTime, 0.25);
  }
}

/** Gọi sau thao tác đầu tiên của người dùng */
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  const c = getCtx();
  void c?.resume();
  startWaves();
  applyAmbience();
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) {
    wavesNode?.stop();
    wavesNode = null;
  } else if (unlocked) startWaves();
  applyAmbience();
}
