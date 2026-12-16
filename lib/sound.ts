"use client";

/**
 * Âm thanh môi trường biển.
 * - Mặc định TỰ TẠO bằng Web Audio API (không cần file).
 * - Nếu có file public/sounds/<tên>.mp3 thì ưu tiên dùng file thật.
 * - Chỉ phát sau khi người dùng đã tương tác (chính sách trình duyệt).
 */
export type SoundName = "swim" | "cast" | "bite" | "reel" | "reveal";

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

function noiseBuffer(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // nhiễu nâu: êm như sóng
    d[i] = last * 3.5;
  }
  return buf;
}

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
    g.gain.exponentialRampToValueAtTime(vol, t + start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
    o.connect(g).connect(out);
    o.start(t + start);
    o.stop(t + start + dur + 0.05);
  };
  const whoosh = (dur: number, from: number, to: number, vol = 0.5) => {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t);
  };
  switch (name) {
    case "swim": // bọt nước lách tách
      [0, 0.08, 0.17].forEach((s, i) => tone(500 + i * 180, s, 0.09, "sine", 0.12, 1200 + i * 200));
      break;
    case "cast": // vút cần + tõm nước
      whoosh(0.45, 2500, 500, 0.6);
      tone(180, 0.42, 0.25, "sine", 0.3, 60);
      break;
    case "bite": // cá giật phao
      tone(660, 0, 0.12, "triangle", 0.35);
      tone(880, 0.12, 0.16, "triangle", 0.35);
      whoosh(0.3, 900, 300, 0.4);
      break;
    case "reel": // tiếng guồng tạch tạch
      for (let i = 0; i < 10; i++) tone(1400 + (i % 2) * 200, i * 0.07, 0.03, "square", 0.06);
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
  src.buffer = noiseBuffer(c, 6);
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 500;
  const g = c.createGain();
  g.gain.value = 0.12;
  // sóng dâng/rút chậm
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

/** Gọi sau thao tác đầu tiên của người dùng */
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  const c = getCtx();
  void c?.resume();
  startWaves();
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) {
    wavesNode?.stop();
    wavesNode = null;
  } else if (unlocked) startWaves();
}
