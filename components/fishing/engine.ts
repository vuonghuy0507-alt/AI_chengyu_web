/**
 * Lõi game "Câu cá lấy may" — canvas 2D, pixel art, không phụ thuộc React.
 *
 * Chiều sâu (vẽ từ xa tới gần):
 *  trời (dải màu theo thời tiết, sao, trăng/mặt trời, cầu vồng) -> 2 lớp mây -> chim -> chớp
 *  -> chân trời (đảo dừa, hải đăng, tàu buồm xa, cá voi phun nước) -> dải biển xa (ánh nắng/trăng phản chiếu)
 *  -> sóng sau -> khối nước nhiều tầng tối dần -> tia nắng -> lớp nền dưới nước (bóng đá, bóng cá voi, tảo xa)
 *  -> đáy biển (rừng tảo, san hô, hải quỳ, xác tàu, rương báu, bạch tuộc, cua) -> sinh vật (nhuộm màu theo độ sâu)
 *  -> thuyền nhấp nhô & nghiêng theo sóng -> dây câu, phao nổi trên sóng -> sóng trước & bọt -> mưa/tuyết/sương.
 * Hệ sinh thái: đàn cá mòi bơi theo bầy, cá mập tuần tra làm cá chạy tán loạn, cá heo nhảy khỏi mặt nước…
 */
import { PAL, SPRITES, type SpriteName } from "@/components/pixel/sprites";
import type { Weather, WeatherKind } from "@/lib/weather";

export type Rarity = "common" | "uncommon" | "rare" | "legendary";
export interface Species {
  id: SpriteName;
  vi: string;
  zh: string;
  rarity: Rarity;
  pts: number;
  depth: [number, number];
  speed: [number, number];
  str: number;
  scale: number;
  weight: number;
}

/** Cá câu được (bộ sưu tập). Cá từ 40 điểm trở lên mang về 2 thành ngữ. */
export const SPECIES: Species[] = [
  { id: "sardine", vi: "Cá mòi", zh: "沙丁鱼", rarity: "common", pts: 8, depth: [0.1, 0.45], speed: [70, 95], str: 0.4, scale: 1, weight: 0 },
  { id: "fishBlue", vi: "Cá xanh biển", zh: "蓝鳞鱼", rarity: "common", pts: 10, depth: [0.08, 0.55], speed: [55, 85], str: 0.55, scale: 1, weight: 22 },
  { id: "fishYellow", vi: "Cá vàng nhỏ", zh: "小黄鱼", rarity: "common", pts: 10, depth: [0.1, 0.6], speed: [60, 90], str: 0.5, scale: 1, weight: 22 },
  { id: "fishGreen", vi: "Cá rong lục", zh: "青藻鱼", rarity: "common", pts: 12, depth: [0.3, 0.8], speed: [45, 75], str: 0.6, scale: 1, weight: 16 },
  { id: "fishPink", vi: "Cá hồng", zh: "粉红鱼", rarity: "uncommon", pts: 20, depth: [0.35, 0.85], speed: [50, 80], str: 0.7, scale: 1.1, weight: 11 },
  { id: "clownfish", vi: "Cá hề", zh: "小丑鱼", rarity: "uncommon", pts: 25, depth: [0.65, 0.95], speed: [40, 65], str: 0.7, scale: 1, weight: 9 },
  { id: "tang", vi: "Cá đuôi gai xanh", zh: "蓝刺尾鱼", rarity: "uncommon", pts: 25, depth: [0.4, 0.9], speed: [60, 95], str: 0.8, scale: 1.1, weight: 8 },
  { id: "lionfish", vi: "Cá sư tử", zh: "狮子鱼", rarity: "uncommon", pts: 30, depth: [0.55, 0.92], speed: [30, 50], str: 0.8, scale: 1, weight: 6 },
  { id: "puffer", vi: "Cá nóc", zh: "河豚", rarity: "rare", pts: 40, depth: [0.5, 0.95], speed: [30, 45], str: 0.95, scale: 1.2, weight: 4 },
  { id: "tuna", vi: "Cá ngừ vây xanh", zh: "蓝鳍金枪鱼", rarity: "rare", pts: 55, depth: [0.2, 0.6], speed: [80, 110], str: 1.05, scale: 1, weight: 9 },
  { id: "angler", vi: "Cá lồng đèn", zh: "鮟鱇鱼", rarity: "rare", pts: 60, depth: [0.86, 0.98], speed: [25, 40], str: 1.0, scale: 1, weight: 2.5 },
  { id: "swordfish", vi: "Cá kiếm", zh: "剑鱼", rarity: "legendary", pts: 90, depth: [0.3, 0.7], speed: [90, 120], str: 1.2, scale: 1, weight: 1.8 },
  // cá mập: không sinh ngẫu nhiên (weight 0) — mấy con cá mập tuần tra đều câu được
  { id: "shark", vi: "Cá mập", zh: "鲨鱼", rarity: "legendary", pts: 100, depth: [0.3, 0.65], speed: [55, 70], str: 1.3, scale: 1, weight: 0 },
  { id: "carpGold", vi: "Cá chép vàng may mắn", zh: "幸运金鲤", rarity: "legendary", pts: 120, depth: [0.7, 0.97], speed: [45, 60], str: 1.15, scale: 1.7, weight: 1.2 },
];
export const RARITY_COLOR: Record<Rarity, string> = { common: "#DCE3EA", uncommon: "#2ED573", rare: "#1E90FF", legendary: "#FFD23F" };
export const isDouble = (s: Species) => s.pts >= 40;

export type Mode = "idle" | "cast" | "line" | "bite" | "fight" | "landing" | "paused";
export type GameEvent =
  | { type: "mode"; mode: Mode }
  | { type: "escaped" }
  | { type: "snapped" }
  | { type: "bite"; species: Species }
  | { type: "caught"; species: Species }
  | { type: "rowing"; on: boolean }
  | { type: "sound"; name: "cast" | "plop" | "bite" | "reel" | "tick" | "snap" | "escape" | "splash" | "catch" | "legend" | "thunder" | "rainbow" | "dolphin" };

/* ------------------------------ màu ------------------------------ */
const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: string, b: string, t: number) => {
  const A = rgb(a);
  const B = rgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const dark = (a: string, t: number) => mix(a, "#000814", t);
const light = (a: string, t: number) => mix(a, "#FFFFFF", t);

interface Palette {
  sky: [string, string, string];
  farSea: string;
  water: string[];
  cloud: string;
  cloudA: number;
  clouds: number;
  sun: boolean;
  amp: number;
  night: boolean;
  rays: boolean;
}
const SKY: Record<WeatherKind, [string, string, string]> = {
  clear: ["#5DB8FF", "#86CCFF", "#B5E2FF"],
  cloudy: ["#8FA8BC", "#A6BBCB", "#BFCFDB"],
  rain: ["#6E8091", "#7F909F", "#93A1AE"],
  storm: ["#2E3848", "#3B4658", "#4D586A"],
  snow: ["#A9BCCD", "#BCCBD8", "#D3DEE7"],
  fog: ["#AEB9C2", "#C0C9D0", "#D2D9DE"],
};
const WATER: Record<WeatherKind, string> = { clear: "#2E9BFF", cloudy: "#3A86C4", rain: "#33709B", storm: "#244E6C", snow: "#468CBE", fog: "#4B88B0" };
const AMP: Record<WeatherKind, number> = { clear: 5, cloudy: 7, rain: 10, storm: 19, snow: 6, fog: 4 };

function palette(w: Weather): Palette {
  const k = w.kind;
  let sky = SKY[k];
  let water = WATER[k];
  if (w.night) {
    sky = k === "storm" ? ["#05080F", "#0A1020", "#121A2E"] : k === "fog" || k === "cloudy" || k === "rain" ? ["#0C1426", "#121D36", "#1B2946"] : ["#061033", "#0C1B4A", "#16306A"];
    water = dark(water, 0.45);
  }
  const bands = Array.from({ length: 8 }, (_, i) => (i === 0 ? light(water, 0.1) : dark(water, i * 0.085)));
  return {
    sky,
    farSea: dark(mix(water, sky[2], 0.35), 0.12),
    water: bands,
    cloud: w.night ? "#2A3550" : k === "storm" ? "#3A4352" : k === "rain" ? "#7D8894" : k === "cloudy" || k === "fog" ? "#AEB8C2" : k === "snow" ? "#D9E1E8" : "#FFFFFF",
    cloudA: k === "clear" ? 0 : 0.55,
    clouds: k === "clear" ? 6 : k === "fog" ? 5 : k === "snow" ? 9 : 14,
    sun: !w.night && (k === "clear" || k === "cloudy" || k === "snow"),
    amp: AMP[k] + Math.min(10, Math.max(0, w.wind - 12) / 4),
    night: w.night,
    rays: !w.night && (k === "clear" || k === "cloudy" || k === "snow"),
  };
}

/* ------------------------------ sprite ------------------------------ */
const cache = new Map<string, HTMLCanvasElement>();
function base(name: SpriteName, flip = false): HTMLCanvasElement {
  const key = `${name}:${flip ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = SPRITES[name] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = rows.length;
  const g = cv.getContext("2d")!;
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      if (r[x] === ".") continue;
      g.fillStyle = PAL[r[x]];
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  cache.set(key, cv);
  return cv;
}
/** sprite nhuộm màu (độ sâu nước, bóng xa, mây giông…) */
function tinted(name: SpriteName, flip: boolean, color: string, a: number): HTMLCanvasElement {
  if (a <= 0.01) return base(name, flip);
  const key = `${name}:${flip ? 1 : 0}:${color}:${a.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const src = base(name, flip);
  const cv = document.createElement("canvas");
  cv.width = src.width;
  cv.height = src.height;
  const g = cv.getContext("2d")!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = a;
  g.fillStyle = color;
  g.fillRect(0, 0, cv.width, cv.height);
  cache.set(key, cv);
  if (cache.size > 900) cache.clear();
  return cv;
}
const SW = new Map<string, number>();
const sw = (n: SpriteName) => {
  let v = SW.get(n);
  if (v === undefined) SW.set(n, (v = Math.max(...(SPRITES[n] as readonly string[]).map((r) => r.length))));
  return v;
};
const sh = (n: SpriteName) => (SPRITES[n] as readonly string[]).length;

/* ------------------------------ tiện ích ------------------------------ */
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function pickSpecies(night: boolean): Species {
  const list = SPECIES.filter((s) => s.weight > 0);
  const w = (s: Species) => s.weight * (night && s.id === "angler" ? 3 : 1);
  let r = Math.random() * list.reduce((a, s) => a + w(s), 0);
  for (const s of list) if ((r -= w(s)) <= 0) return s;
  return list[0];
}

type Role = "fish" | "school" | "shark" | "dolphin" | "turtle" | "manta" | "jelly";
interface Fish {
  role: Role;
  sp: Species | null;
  sprite: SpriteName;
  scale: number;
  x: number;
  y: number;
  vy: number;
  baseY: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  state: "swim" | "curious" | "hooked" | "flee" | "air";
  timer: number;
  school?: number;
  off?: { x: number; y: number };
  jumpIn?: number;
  angle?: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  grav: number;
  /** true = toạ độ màn hình (mưa, tuyết) */
  screen?: boolean;
  melt?: boolean;
}

const BOAT_W = 96;
const BOAT_H = 66;
const BOAT_WATER = 55;
const HAND = { x: 58, y: 38 };
const HEAD = { x: 41, y: 20 };
const LANTERN = { x: 88, y: 22 };

export class FishingEngine {
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private px = 4;
  private worldW = 2600;
  private horizon = 200;
  private surface = 300;
  private seabed = 700;
  private camX = 0;
  private t = 0;
  private last = 0;
  private raf = 0;
  private fish: Fish[] = [];
  private parts: Particle[] = [];
  private emit: (e: GameEvent) => void;
  private weather: Weather = { kind: "clear", night: false, rainbow: false, wind: 10, temp: null, city: null, source: "random" };
  private pal: Palette = palette(this.weather);
  private bolt: { x: number; pts: [number, number][]; life: number } | null = null;
  private flash = 0;
  private nextBolt = 5;
  private thunderAt = -1;
  private schoolLeads: { x: number; y: number; dir: 1 | -1; speed: number; baseY: number; phase: number }[] = [];
  private zh = false;

  // điều khiển
  left = false;
  right = false;
  private hold = false;
  private pressed = false;

  // thuyền & câu
  private boatX = 900;
  private vx = 0;
  private facing: 1 | -1 = 1;
  private rowing = false;
  mode: Mode = "idle";
  private modeBefore: Mode = "idle";
  private hook = { x: 0, y: 0, sx: 0, sy: 0, tx: 0, t: 0 };
  private biter: Fish | null = null;
  private curious: Fish | null = null;
  private biteT = 0;
  private tension = 0;
  private stamina = 1;
  private surge = 0;
  private surgeIn = 1.5;
  private landT = 0;
  private snapT = 0;
  private rodKick = 0;
  private tickT = 0;
  private hookVx = 0;

  constructor(cv: HTMLCanvasElement, emit: (e: GameEvent) => void) {
    this.cv = cv;
    this.g = cv.getContext("2d")!;
    this.emit = emit;
    this.resize();
    this.boatX = this.worldW * 0.4;
    this.camX = this.boatX - this.W / 2;
    this.populate();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  setLang(zh: boolean) {
    this.zh = zh;
  }
  setWeather(w: Weather) {
    const was = this.weather;
    this.weather = w;
    this.pal = palette(w);
    if (w.rainbow && !w.night && (!was.rainbow || was.night)) this.emit({ type: "sound", name: "rainbow" });
    if (w.kind === "storm") this.nextBolt = rnd(1.5, 4);
    // xoá mưa/tuyết cũ khi đổi thời tiết
    this.parts = this.parts.filter((q) => !q.screen);
  }
  getWeather() {
    return this.weather;
  }
  destroy() {
    cancelAnimationFrame(this.raf);
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = Math.max(320, r.width);
    this.H = Math.max(380, r.height);
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    this.px = this.W < 560 ? 2 : this.W < 1000 ? 3 : 4;
    while (this.px > 2 && BOAT_H * this.px > this.H * 0.3) this.px--;
    const old = this.worldW;
    this.worldW = Math.max(this.W * 3.2, 2600);
    this.surface = Math.round(this.H * (this.W < 560 ? 0.46 : 0.48));
    this.horizon = this.surface - Math.max(26, Math.round(this.H * 0.07));
    this.seabed = this.H - Math.max(30, Math.round(this.H * 0.07));
    if (old !== this.worldW && this.fish.length) {
      const k = this.worldW / old;
      this.boatX = clamp(this.boatX * k, 150, this.worldW - 150);
      this.fish.forEach((f) => (f.x *= k));
      this.schoolLeads.forEach((s) => (s.x *= k));
    }
  }

  private depthY(d: number) {
    return this.surface + 30 + d * (this.seabed - this.surface - 70);
  }
  private depthOf(y: number) {
    return clamp((y - this.surface) / Math.max(1, this.seabed - this.surface), 0, 1);
  }

  /* ------------------------------ sinh vật ------------------------------ */
  private populate() {
    const n = Math.round(this.worldW / 110);
    for (let i = 0; i < n; i++) this.spawnFish(true);
    // đàn cá mòi
    const sardine = SPECIES[0];
    for (let s = 0; s < 4; s++) {
      const lead = { x: rnd(200, this.worldW - 200), y: 0, dir: (Math.random() < 0.5 ? 1 : -1) as 1 | -1, speed: rnd(60, 85), baseY: this.depthY(rnd(0.1, 0.45)), phase: rnd(0, 6) };
      lead.y = lead.baseY;
      this.schoolLeads.push(lead);
      const m = Math.round(rnd(10, 15));
      for (let i = 0; i < m; i++)
        this.fish.push({ role: "school", sp: sardine, sprite: "sardine", scale: 1, x: lead.x + rnd(-60, 60), y: lead.y + rnd(-30, 30), vy: 0, baseY: lead.baseY, dir: lead.dir, speed: lead.speed, phase: rnd(0, 6), state: "swim", timer: 0, school: s, off: { x: rnd(-70, 70), y: rnd(-28, 28) } });
    }
    const add = (role: Role, sprite: SpriteName, depth: [number, number], speed: [number, number], scale = 1) => {
      const y = this.depthY(rnd(depth[0], depth[1]));
      this.fish.push({ role, sp: null, sprite, scale, x: rnd(100, this.worldW - 100), y, vy: 0, baseY: y, dir: Math.random() < 0.5 ? 1 : -1, speed: rnd(speed[0], speed[1]), phase: rnd(0, 6), state: "swim", timer: 0, jumpIn: rnd(2, 6) });
    };
    const sharkSp = SPECIES.find((x) => x.id === "shark")!;
    for (let i = 0; i < 2; i++) {
      add("shark", "shark", [0.35, 0.62], [55, 70]);
      this.fish[this.fish.length - 1].sp = sharkSp;
    }
    for (let i = 0; i < 3; i++) add("dolphin", "dolphin", [0.02, 0.12], [120, 150]);
    for (let i = 0; i < 2; i++) add("turtle", "turtle", [0.2, 0.7], [25, 35]);
    for (let i = 0; i < 2; i++) add("manta", "manta", [0.5, 0.85], [30, 45]);
    for (let i = 0; i < 6; i++) add("jelly", "jelly", [0.1, 0.7], [6, 12]);
  }

  private spawnFish(anywhere: boolean) {
    const sp = pickSpecies(this.weather.night);
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const y = this.depthY(rnd(sp.depth[0], sp.depth[1]));
    const fx = anywhere ? rnd(40, this.worldW - 40) : dir > 0 ? -80 : this.worldW + 80;
    this.fish.push({ role: "fish", sp, sprite: sp.id, scale: sp.scale, x: fx, y, vy: 0, baseY: y, dir, speed: rnd(sp.speed[0], sp.speed[1]), phase: rnd(0, 6), state: "swim", timer: 0 });
  }

  /* ------------------------------ điều khiển ------------------------------ */
  press() {
    if (this.mode === "paused") return;
    this.pressed = true;
    this.hold = true;
  }
  release() {
    this.hold = false;
  }
  pause(p: boolean) {
    if (p && this.mode !== "paused") {
      this.modeBefore = this.mode;
      this.setMode("paused");
    } else if (!p && this.mode === "paused") this.setMode(this.modeBefore === "landing" ? "idle" : this.modeBefore);
    this.hold = false;
    this.left = this.right = false;
  }
  private setMode(m: Mode) {
    this.mode = m;
    this.emit({ type: "mode", mode: m });
  }

  /* ------------------------------ sóng ------------------------------ */
  private wave(x: number) {
    const a = this.pal.amp * (this.px / 4 + 0.25);
    const t = this.t;
    return a * (0.55 * Math.sin(x * 0.0095 - t * 1.25) + 0.3 * Math.sin(x * 0.021 + t * 1.85 + 1.3) + 0.15 * Math.sin(x * 0.049 - t * 3.1));
  }
  private surf(x: number) {
    return this.surface + this.wave(x);
  }

  /* ------------------------------ thuyền (theo sóng) ------------------------------ */
  private tilt() {
    const k = 34;
    const max = this.weather.kind === "storm" ? 0.3 : 0.16;
    return clamp(Math.atan2(this.wave(this.boatX + k) - this.wave(this.boatX - k), 2 * k), -max, max);
  }
  /** điểm trên sprite thuyền (ô sprite) -> toạ độ thế giới */
  private boatPt(sx: number, sy: number) {
    const lx = ((this.facing > 0 ? sx : BOAT_W - sx) - BOAT_W / 2) * this.px;
    const ly = (sy - BOAT_WATER) * this.px;
    const a = this.tilt();
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { x: this.boatX + lx * c - ly * s, y: this.surf(this.boatX) - this.px + lx * s + ly * c };
  }
  private hand() {
    return this.boatPt(HAND.x, HAND.y);
  }
  private rodTip() {
    const h = this.hand();
    const len = 64 * this.px;
    let ang = -52;
    if (this.mode === "cast") ang = this.hook.t < 0.3 ? -52 - 72 * (this.hook.t / 0.3) : -124 + 94 * Math.min(1, (this.hook.t - 0.3) / 0.18);
    if (this.mode === "bite") ang = -28 + Math.sin(this.t * 40) * 7;
    if (this.mode === "fight") ang = -26 - (this.hold ? 14 : 0) + Math.sin(this.t * 30) * this.tension * 6;
    if (this.mode === "line") ang = -40 + Math.sin(this.t * 2) * 1.5;
    ang -= this.rodKick * 25;
    const a = (ang * Math.PI) / 180 + this.tilt() * this.facing;
    return { x: h.x + Math.cos(a) * len * this.facing, y: h.y + Math.sin(a) * len };
  }

  /* ------------------------------ vòng lặp ------------------------------ */
  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode !== "paused") this.update(dt);
    else this.t += dt * 0.25; // cảnh vẫn chuyển động nhẹ khi tạm dừng
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private update(dt: number) {
    this.t += dt;
    const pressed = this.pressed;
    this.pressed = false;
    this.rodKick = Math.max(0, this.rodKick - dt * 4);
    this.snapT = Math.max(0, this.snapT - dt);
    this.flash = Math.max(0, this.flash - dt * 2.2);

    // chèo thuyền: chỉ khi chưa thả câu
    const canMove = this.mode === "idle";
    const acc = 820;
    if (canMove && this.left) {
      this.vx -= acc * dt;
      this.facing = -1;
    }
    if (canMove && this.right) {
      this.vx += acc * dt;
      this.facing = 1;
    }
    if (!canMove || (!this.left && !this.right)) this.vx *= Math.pow(0.1, dt);
    if (this.weather.kind === "storm" && canMove) this.vx += Math.sin(this.t * 0.4) * 30 * dt;
    this.vx = clamp(this.vx, -230, 230);
    const margin = (BOAT_W * this.px) / 2 + 30;
    this.boatX = clamp(this.boatX + this.vx * dt, margin, this.worldW - margin);
    if (this.boatX <= margin || this.boatX >= this.worldW - margin) this.vx *= 0.5;
    const rowing = Math.abs(this.vx) > 40;
    if (rowing !== this.rowing) {
      this.rowing = rowing;
      this.emit({ type: "rowing", on: rowing });
    }
    if (Math.abs(this.vx) > 50 && Math.random() < dt * 40) {
      // bọt sóng ở mũi và vệt nước sau đuôi
      const fwd = this.vx > 0 === this.facing > 0;
      const bow = this.boatPt(fwd ? 92 : 4, 54);
      this.parts.push({ x: bow.x, y: this.surf(bow.x) - 2, vx: this.vx * 0.3 + rnd(-30, 30), vy: rnd(-110, -40), life: 0.5, max: 0.5, color: "#FFFFFF", size: this.px, grav: 380 });
      const st = this.boatPt(fwd ? 6 : 90, 56);
      this.parts.push({ x: st.x, y: this.surf(st.x), vx: -this.vx * 0.15, vy: rnd(-12, 0), life: 1.1, max: 1.1, color: "#E8F7FF", size: this.px, grav: 0 });
    }

    // camera
    const want = this.mode === "line" || this.mode === "bite" || this.mode === "fight" ? (this.boatX + this.hook.x) / 2 - this.W / 2 : this.boatX - this.W / 2 + this.vx * 0.5;
    this.camX += (clamp(want, 0, this.worldW - this.W) - this.camX) * Math.min(1, dt * 3.2);

    this.updateCreatures(dt);
    this.updateWeather(dt);

    switch (this.mode) {
      case "idle":
        if (pressed) this.cast();
        break;
      case "cast": {
        this.hook.t += dt / 0.75;
        const tip = this.rodTip();
        if (this.hook.t < 0.48) {
          this.hook.x = this.hook.sx = tip.x;
          this.hook.y = this.hook.sy = tip.y;
        } else {
          const p = Math.min(1, (this.hook.t - 0.48) / 0.52);
          this.hook.x = this.hook.sx + (this.hook.tx - this.hook.sx) * p;
          this.hook.y = this.hook.sy + (this.surf(this.hook.tx) - this.hook.sy) * p - Math.sin(p * Math.PI) * 140;
        }
        if (this.hook.t >= 1) {
          this.hook.y = this.surf(this.hook.x) + 2;
          this.splash(this.hook.x, this.surf(this.hook.x), 12, "#FFFFFF");
          this.ring(this.hook.x);
          this.emit({ type: "sound", name: "plop" });
          this.setMode("line");
        }
        break;
      }
      case "line": {
        if (this.hold) this.hook.y -= 150 * dt;
        else this.hook.y += 72 * dt;
        this.hook.y = Math.min(this.hook.y, this.seabed - 16);
        if (this.hold) this.hook.x += (this.hand().x + this.facing * 30 - this.hook.x) * dt * 0.4;
        if (this.hook.y <= this.surf(this.hook.x)) {
          this.curious && (this.curious.state = "swim");
          this.curious = null;
          this.setMode("idle");
        }
        break;
      }
      case "bite": {
        this.biteT -= dt;
        if (this.biter) this.attach(this.biter, Math.sin(this.t * 18) * 1.5, dt);
        if (pressed) {
          this.rodKick = 1;
          this.hookVx = 0;
          this.tension = 0.25;
          this.stamina = 1;
          this.surge = 0;
          this.surgeIn = rnd(1, 2);
          this.emit({ type: "sound", name: "reel" });
          this.setMode("fight");
        } else if (this.biteT <= 0) {
          this.loseFish();
          this.emit({ type: "sound", name: "escape" });
          this.emit({ type: "escaped" });
          this.setMode("line");
        }
        break;
      }
      case "fight": {
        const f = this.biter!;
        const str = f.sp!.str;
        this.surgeIn -= dt;
        if (this.surgeIn <= 0) {
          this.surge = rnd(0.5, 0.9);
          this.surgeIn = rnd(1.4, 2.8);
          this.splash(this.hook.x, this.hook.y, 4, "#9FEFFF");
        }
        this.surge = Math.max(0, this.surge - dt);
        const pull = str * (this.surge > 0 ? 1.8 : 1) * (0.35 + 0.65 * this.stamina);
        if (this.hold) {
          this.hook.y -= 84 * (1 - 0.35 * Math.min(1, pull)) * dt;
          this.tension += (0.2 + 0.42 * pull) * dt;
          this.stamina = Math.max(0, this.stamina - (0.1 / str) * dt);
          this.tickT -= dt;
          if (this.tickT <= 0) {
            this.tickT = 0.085;
            this.emit({ type: "sound", name: "tick" });
          }
        } else {
          this.hook.y += 34 * pull * dt;
          this.tension -= 0.6 * dt;
          this.stamina = Math.max(0, this.stamina - (0.03 / str) * dt);
        }
        this.tension = clamp(this.tension, 0, 1.05);
        this.hook.y = Math.min(this.hook.y, this.seabed - 16);
        const hx = this.hand().x;
        const x0 = this.hook.x;
        // cá kéo qua lại chậm rãi, mạnh hơn khi vùng vẫy (surge)
        this.hook.x += Math.sin(this.t * 0.9 + f.phase) * 42 * pull * dt;
        this.hook.x = clamp(this.hook.x, hx - 280, hx + 280);
        // hướng đầu cá theo vận tốc đã làm mượt, có ngưỡng trễ -> không lật hình qua lại
        this.hookVx += ((this.hook.x - x0) / Math.max(dt, 0.001) - this.hookVx) * Math.min(1, dt * 3);
        if (this.hookVx > 12) f.dir = 1;
        else if (this.hookVx < -12) f.dir = -1;
        this.attach(f, Math.sin(this.t * 6) * (this.surge > 0 ? 2 : 0.8), dt);
        if (Math.random() < dt * 8) this.parts.push({ x: this.hook.x, y: this.hook.y, vx: rnd(-10, 10), vy: rnd(-45, -20), life: 1.4, max: 1.4, color: "#BFF3FF", size: Math.max(2, this.px - 1), grav: -10 });
        if (this.tension >= 1) {
          this.loseFish(true);
          this.emit({ type: "sound", name: "snap" });
          this.emit({ type: "snapped" });
          this.snapT = 0.35;
          this.setMode("idle");
        } else if (this.hook.y <= this.surf(this.hook.x) + 4) {
          this.landT = 0;
          this.hook.sx = this.hook.x;
          this.splash(this.hook.x, this.surf(this.hook.x), 22, "#FFFFFF");
          this.ring(this.hook.x);
          this.emit({ type: "sound", name: "splash" });
          this.setMode("landing");
        }
        break;
      }
      case "landing": {
        this.landT += dt;
        const f = this.biter!;
        const p = Math.min(1, this.landT);
        const dst = this.boatPt(69, 30);
        const sx = this.hook.sx;
        const fw = sw(f.sprite) * this.fpx(f);
        f.x = sx + (dst.x - sx) * p - fw / 2;
        f.y = this.surf(sx) + (dst.y - this.surf(sx)) * p - Math.sin(p * Math.PI) * 180;
        f.dir = dst.x > sx ? 1 : -1;
        if (Math.random() < 0.6) this.parts.push({ x: f.x + fw / 2, y: f.y + 6, vx: rnd(-20, 20), vy: rnd(10, 40), life: 0.5, max: 0.5, color: "#BFF3FF", size: this.px, grav: 400 });
        if (p >= 1) {
          const gold = f.sp!.rarity === "legendary";
          this.splash(dst.x, dst.y, gold ? 30 : 14, gold ? "#FFD23F" : "#9FEFFF");
          this.fish = this.fish.filter((x) => x !== f);
          this.biter = null;
          if (f.role === "shark") {
            // một con cá mập khác bơi vào từ mép biển
            const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
            const y = this.depthY(rnd(0.35, 0.62));
            this.fish.push({ ...f, x: dir > 0 ? -300 : this.worldW + 100, y, baseY: y, dir, state: "swim", timer: 0, angle: 0 });
          } else this.spawnFish(false);
          this.emit({ type: "sound", name: gold || f.sp!.rarity === "rare" ? "legend" : "catch" });
          this.setMode("idle");
          this.emit({ type: "caught", species: f.sp! });
        }
        break;
      }
    }

    // hạt
    this.parts = this.parts.filter((q) => (q.life -= dt) > 0);
    for (const q of this.parts) {
      q.vy += q.grav * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.melt && q.y > this.surface + 4) q.life = 0;
    }
    if (this.parts.length > 1100) this.parts.splice(0, this.parts.length - 1100);
    // bọt khí từ đáy, rương báu
    if (Math.random() < dt * 4) this.parts.push({ x: this.camX + rnd(0, this.W), y: this.seabed - 6, vx: 0, vy: rnd(-40, -22), life: 7, max: 7, color: "#BFF3FF", size: Math.max(2, this.px - 1), grav: 0 });
    const chest = this.worldW * 0.3;
    if (Math.random() < dt * 3) this.parts.push({ x: chest + 8 * this.px + rnd(-4, 4), y: this.seabed - 14 * Math.max(2, this.px - 1), vx: rnd(-4, 4), vy: rnd(-50, -30), life: 6, max: 6, color: "#DFF9FF", size: Math.max(2, this.px - 1), grav: 0 });
  }

  private cast() {
    this.hook.t = 0;
    this.hook.tx = clamp(this.hand().x + this.facing * rnd(160, 210) * (this.px / 3), 30, this.worldW - 30);
    this.vx = 0;
    this.emit({ type: "sound", name: "cast" });
    this.setMode("cast");
  }

  private fpx(f: Fish) {
    return Math.max(2, Math.round((this.px - 1) * f.scale));
  }
  /** gắn cá vào lưỡi câu: miệng cá bám theo mồi, chuyển động được làm mượt (không giật, không nhảy hình) */
  private attach(f: Fish, jitter: number, dt: number) {
    const w = sw(f.sprite) * this.fpx(f);
    const h = sh(f.sprite) * this.fpx(f);
    const tx = f.dir < 0 ? this.hook.x - w * 0.04 : this.hook.x - w * 0.96;
    const ty = this.hook.y - h * 0.55 + jitter;
    const k = Math.min(1, dt * 10);
    f.x += (tx - f.x) * k;
    f.y += (ty - f.y) * k;
  }
  private loseFish(snap = false) {
    const f = this.biter || this.curious;
    if (f) {
      f.state = "flee";
      f.dir = f.x + 10 > this.hook.x ? 1 : -1;
      f.speed = (f.sp?.speed[1] || 80) * 1.6;
      f.timer = 3;
      f.vy = 0;
    }
    this.biter = null;
    this.curious = null;
    if (snap) {
      this.hook.y = this.surface;
      this.tension = 0;
    }
  }

  private updateCreatures(dt: number) {
    const hookIn = this.mode === "line" && this.hook.y > this.surf(this.hook.x) + 10;
    const shark = this.fish.find((f) => f.role === "shark" && f.state !== "hooked");
    const sharkW = shark ? sw("shark") * this.fpx(shark) : 0;
    // đầu đàn cá mòi
    for (const s of this.schoolLeads) {
      s.x += s.dir * s.speed * dt;
      s.y = s.baseY + Math.sin(this.t * 0.7 + s.phase) * 26;
      if (s.x < 80) s.dir = 1;
      else if (s.x > this.worldW - 80) s.dir = -1;
      else if (Math.random() < dt * 0.03) s.dir = -s.dir as 1 | -1;
      if (shark && Math.abs(shark.x + sharkW / 2 - s.x) < 260 && Math.abs(shark.y - s.y) < 120) s.dir = (s.x > shark.x + sharkW / 2 ? 1 : -1) as 1 | -1;
    }
    for (const f of this.fish) {
      if (f.state === "hooked") continue;
      const fp = this.fpx(f);
      const w = sw(f.sprite) * fp;
      const h = sh(f.sprite) * fp;
      // sợ cá mập
      if (shark && f !== shark && (f.role === "fish" || f.role === "school") && f.state === "swim") {
        const dx = f.x + w / 2 - (shark.x + sharkW / 2);
        if (Math.abs(dx) < 230 && Math.abs(f.y - shark.y) < 110) {
          f.state = "flee";
          f.dir = dx > 0 ? 1 : -1;
          f.timer = 1.6;
          f.speed = Math.max(f.speed, 90) * 1.8;
          f.vy = rnd(-60, 60);
        }
      }
      switch (f.role) {
        case "school": {
          const L = this.schoolLeads[f.school!];
          if (f.state === "flee") {
            f.x += f.dir * f.speed * dt;
            f.y = clamp(f.y + f.vy * dt, this.surface + 20, this.seabed - 30);
            f.timer -= dt;
            if (f.timer <= 0) {
              f.state = "swim";
              f.speed = L.speed;
            }
          } else if (f.state === "curious") this.approach(f, dt, w, h, hookIn);
          else {
            const tx = L.x + f.off!.x + Math.sin(this.t * 1.3 + f.phase) * 10;
            const ty = L.y + f.off!.y + Math.cos(this.t * 1.1 + f.phase) * 6;
            f.x += (tx - f.x) * Math.min(1, dt * 1.6) + L.dir * L.speed * dt * 0.6;
            f.y += (ty - f.y) * Math.min(1, dt * 1.8);
            f.dir = L.dir;
            this.maybeCurious(f, dt, w, h, hookIn);
          }
          break;
        }
        case "fish": {
          if (f.state === "flee") {
            f.x += f.dir * f.speed * dt;
            f.y = clamp(f.y + f.vy * dt, this.surface + 20, this.seabed - 30);
            f.timer -= dt;
            if (f.timer <= 0) {
              f.state = "swim";
              f.speed = rnd(f.sp!.speed[0], f.sp!.speed[1]);
            }
          } else if (f.state === "curious") this.approach(f, dt, w, h, hookIn);
          else {
            f.x += f.dir * f.speed * dt;
            f.y += (f.baseY + Math.sin(this.t * 1.3 + f.phase) * 10 - f.y) * Math.min(1, dt * 2);
            if (Math.random() < dt * 0.05) f.dir = -f.dir as 1 | -1;
            this.maybeCurious(f, dt, w, h, hookIn);
          }
          if (Math.random() < dt * 0.25) this.parts.push({ x: f.dir < 0 ? f.x : f.x + w, y: f.y + h / 3, vx: 0, vy: -30, life: 2, max: 2, color: "#DFF9FF", size: Math.max(2, this.px - 1), grav: -5 });
          break;
        }
        case "shark": {
          if (f.state === "curious") this.approach(f, dt, w, h, hookIn);
          else if (f.state === "flee") {
            f.x += f.dir * f.speed * dt;
            f.timer -= dt;
            if (f.timer <= 0) {
              f.state = "swim";
              f.speed = rnd(55, 70);
            }
          } else {
            f.x += f.dir * f.speed * dt;
            f.y += (f.baseY + Math.sin(this.t * 0.5 + f.phase) * 24 - f.y) * Math.min(1, dt);
            this.maybeCurious(f, dt, w, h, hookIn);
          }
          break;
        }
        case "turtle":
        case "manta": {
          f.x += f.dir * f.speed * dt;
          f.y += (f.baseY + Math.sin(this.t * 0.5 + f.phase) * 24 - f.y) * Math.min(1, dt);
          break;
        }
        case "jelly": {
          f.x += Math.sin(this.t * 0.3 + f.phase) * 8 * dt;
          f.y = f.baseY + Math.sin(this.t * 0.6 + f.phase) * 40;
          break;
        }
        case "dolphin": {
          if (f.state === "air") {
            f.vy += 520 * dt;
            f.x += f.dir * 190 * dt;
            f.y += f.vy * dt;
            f.angle = Math.atan2(f.vy, 190) * f.dir * -1 * -1;
            if (f.vy > 0 && f.y > this.surf(f.x + w / 2) - h / 3) {
              f.state = "swim";
              f.angle = 0;
              this.splash(f.x + w / 2, this.surf(f.x + w / 2), 14, "#FFFFFF");
              this.ring(f.x + w / 2);
              f.jumpIn = rnd(4, 9);
            }
          } else {
            f.x += f.dir * f.speed * dt;
            f.y += (f.baseY + Math.sin(this.t * 1.6 + f.phase) * 14 - f.y) * Math.min(1, dt * 2);
            f.jumpIn = (f.jumpIn || 5) - dt;
            if (f.jumpIn <= 0) {
              f.state = "air";
              f.vy = -rnd(330, 400);
              this.splash(f.x + w / 2, this.surf(f.x + w / 2), 10, "#FFFFFF");
              if (f.x > this.camX - 50 && f.x < this.camX + this.W + 50) this.emit({ type: "sound", name: "dolphin" });
            }
          }
          break;
        }
      }
      if (f.role !== "school" && (f.x < -120 || f.x > this.worldW + 120)) {
        if (f.state === "flee") f.state = "swim";
        f.dir = (f.x < 0 ? 1 : -1) as 1 | -1;
      }
    }
  }

  /** miệng cá (cá vẽ hướng trái: miệng ở mép trái; lật hướng phải: mép phải) */
  private mouth(f: Fish, w: number, h: number) {
    return { x: f.dir < 0 ? f.x + w * 0.04 : f.x + w * 0.96, y: f.y + h * 0.55 };
  }
  private maybeCurious(f: Fish, _dt: number, w: number, h: number, hookIn: boolean) {
    if (!hookIn || !f.sp || this.mode !== "line") return;
    const m = this.mouth(f, w, h);
    const dx = this.hook.x - m.x;
    const dy = this.hook.y - m.y;
    // đưa mồi chạm đúng miệng cá -> cá cắn câu ngay
    if (Math.hypot(dx, dy) < Math.max(16, h * 0.5)) return this.bite(f);
    // mồi ở ngay trước mặt cá -> cá bơi tới đớp (không còn phụ thuộc may rủi)
    if (!this.curious && Math.abs(dx) < 170 && Math.abs(dy) < Math.max(60, h) && Math.sign(dx) === f.dir) {
      f.state = "curious";
      f.timer = 8;
      this.curious = f;
    }
  }
  private bite(f: Fish) {
    if (this.curious && this.curious !== f) this.curious.state = "swim";
    f.state = "hooked";
    this.curious = null;
    this.biter = f;
    const r = f.sp!.rarity;
    this.biteT = r === "legendary" ? 0.9 : r === "rare" ? 1 : 1.15;
    this.emit({ type: "sound", name: "bite" });
    this.emit({ type: "bite", species: f.sp! });
    this.ring(this.hook.x);
    this.setMode("bite");
  }
  private approach(f: Fish, dt: number, w: number, h: number, hookIn: boolean) {
    if (!hookIn || this.mode !== "line") {
      f.state = "swim";
      if (this.curious === f) this.curious = null;
      return;
    }
    const m = this.mouth(f, w, h);
    const dx = this.hook.x - m.x;
    const dy = this.hook.y - m.y;
    // chỉ quay đầu khi mồi đã ở hẳn phía sau (tránh lật hình liên tục -> cá nhấp nháy)
    if (Math.sign(dx) !== f.dir && Math.abs(dx) > w * 0.6) f.dir = dx > 0 ? 1 : -1;
    const d = Math.hypot(dx, dy) || 1;
    const v = Math.min(d / Math.max(dt, 0.001), Math.max(f.speed * 1.2, 100));
    f.x += (dx / d) * v * dt;
    f.y += (dy / d) * v * dt;
    f.timer -= dt;
    if (d < Math.max(12, h * 0.45)) this.bite(f);
    else if (f.timer <= 0) {
      f.state = "flee";
      f.dir = (dx > 0 ? -1 : 1) as 1 | -1;
      f.timer = 1.2;
      f.vy = 0;
      this.curious = null;
    }
  }

  /* ------------------------------ thời tiết ------------------------------ */
  private updateWeather(dt: number) {
    const k = this.weather.kind;
    const W = this.W;
    const wind = (this.weather.wind || 10) * (k === "storm" ? 9 : 4);
    if (k === "rain" || k === "storm") {
      const n = (k === "storm" ? 420 : 200) * dt * (W / 1000);
      for (let i = 0; i < n; i++) this.parts.push({ x: rnd(-100, W + 100), y: -10, vx: wind * 0.6, vy: rnd(700, 900), life: 2, max: 2, color: "#C9DCEB", size: 1, grav: 0, screen: true });
      const m = (k === "storm" ? 60 : 30) * dt * (W / 1000);
      for (let i = 0; i < m; i++) {
        const x = this.camX + rnd(0, W);
        this.parts.push({ x, y: this.surf(x) - 1, vx: rnd(-20, 20), vy: rnd(-80, -30), life: 0.25, max: 0.25, color: "#E6F4FF", size: Math.max(2, this.px - 1), grav: 600 });
      }
    }
    if (k === "snow") {
      const n = 90 * dt * Math.max(0.6, W / 1000);
      for (let i = 0; i < n; i++) this.parts.push({ x: rnd(-50, W + 50), y: -8, vx: rnd(-20, 20) + wind * 0.2, vy: rnd(40, 80), life: 14, max: 14, color: Math.random() < 0.2 ? "#DCE9F5" : "#FFFFFF", size: Math.random() < 0.3 ? Math.max(3, this.px + 1) : Math.max(2, this.px), grav: 0, screen: true, melt: true });
    }
    if (k === "storm") {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        const x = rnd(W * 0.1, W * 0.9);
        const pts: [number, number][] = [[x, 0]];
        let cx = x;
        let cy = 0;
        while (cy < this.horizon) {
          cy += rnd(18, 34);
          cx += rnd(-26, 26);
          pts.push([cx, Math.min(cy, this.horizon)]);
        }
        this.bolt = { x, pts, life: 0.35 };
        this.flash = 1;
        this.thunderAt = this.t + rnd(0.2, 1.1);
        this.nextBolt = rnd(4, 9);
      }
      if (this.thunderAt > 0 && this.t >= this.thunderAt) {
        this.thunderAt = -1;
        this.emit({ type: "sound", name: "thunder" });
      }
    }
    if (this.bolt && (this.bolt.life -= dt) <= 0) this.bolt = null;
    for (const q of this.parts) if (q.screen && q.melt) q.vx += Math.sin(this.t * 1.5 + q.y * 0.02) * 12 * dt;
  }

  private splash(x: number, y: number, n: number, color: string) {
    for (let i = 0; i < n; i++)
      this.parts.push({ x, y: y - 1, vx: rnd(-100, 100), vy: rnd(-240, -80), life: rnd(0.5, 0.9), max: 0.9, color: Math.random() < 0.3 ? "#9FEFFF" : color, size: this.px + (Math.random() < 0.3 ? this.px : 0), grav: 540 });
  }
  /** vòng sóng lan trên mặt nước */
  private ring(x: number) {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) this.parts.push({ x, y: this.surf(x) - 1, vx: s * (50 + i * 35), vy: 0, life: 0.7, max: 0.7, color: "#FFFFFF", size: this.px, grav: 0 });
  }

  /* -------------------------------- vẽ -------------------------------- */
  private draw() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    const { W, H, px } = this;
    const cam = Math.round(this.camX);
    const P = this.pal;
    const k = this.weather.kind;
    const night = P.night;
    const S = this.surface;
    const hz = this.horizon;

    /* ---- trời: 3 dải + hàng chấm chuyển màu kiểu pixel ---- */
    const b1 = Math.round(hz * 0.45);
    const b2 = Math.round(hz * 0.78);
    g.fillStyle = P.sky[0];
    g.fillRect(0, 0, W, b1);
    g.fillStyle = P.sky[1];
    g.fillRect(0, b1, W, b2 - b1);
    g.fillStyle = P.sky[2];
    g.fillRect(0, b2, W, hz - b2 + 1);
    for (const [y, c] of [
      [b1, P.sky[0]],
      [b2, P.sky[1]],
    ] as [number, string][]) {
      g.fillStyle = c;
      for (let x = 0, i = 0; x < W; x += px * 2, i++) g.fillRect(x + (i % 2 ? px : 0), y, px, px);
      for (let x = px; x < W; x += px * 4) g.fillRect(x, y + px, px, px);
    }

    // sao
    if (night && k !== "storm" && k !== "fog") {
      for (let i = 0; i < 90; i++) {
        const sx = (((hash(i) * (W + 400) - cam * 0.02) % (W + 50)) + W + 50) % (W + 50);
        const sy = hash(i + 50) * hz * 0.85;
        const tw = Math.sin(this.t * (1 + hash(i + 7) * 3) + i) > 0.3;
        g.fillStyle = tw ? "#FFFFFF" : "#9FB4E6";
        const s = hash(i + 3) > 0.9 ? px : Math.max(1, px - 2);
        g.fillRect(Math.round(sx), Math.round(sy), s, s);
      }
    }
    // mặt trời / trăng
    if (P.sun) {
      const x = Math.round(W * 0.82 - cam * 0.03);
      const y = Math.round(hz * 0.16);
      g.globalAlpha = k === "cloudy" ? 0.55 : k === "snow" ? 0.7 : 1;
      const rot = Math.floor(this.t * 2) % 2;
      g.fillStyle = "#FFE89A";
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * Math.PI * 2 + rot * 0.2;
        g.fillRect(Math.round(x + 11.5 * px + Math.cos(an) * 15 * px), Math.round(y + 12 * px + Math.sin(an) * 15 * px), px * 2, px * 2);
      }
      g.drawImage(base("sun"), x, y, 23 * px, 24 * px);
      g.globalAlpha = 1;
    } else if (night) {
      g.drawImage(base("moon"), Math.round(W * 0.8 - cam * 0.03), Math.round(hz * 0.14), 16 * px, 16 * px);
    }
    // cầu vồng
    if (this.weather.rainbow && !night && (k === "clear" || k === "cloudy")) {
      const cols = ["#FF4D4D", "#FF9A3C", "#FFD23F", "#4CD964", "#2E9BFF", "#3B5BDB", "#9C27B0"];
      const cx = W * 0.33 - cam * 0.05;
      const R = Math.min(W * 0.42, hz * 1.4);
      g.globalAlpha = 0.42;
      cols.forEach((c, i) => {
        g.fillStyle = c;
        const r = R - i * px * 2;
        for (let x = -r; x <= r; x += px) {
          const y = hz - Math.sqrt(Math.max(0, r * r - x * x));
          g.fillRect(Math.round((cx + x) / px) * px, Math.round(y / px) * px, px, px * 2);
        }
      });
      g.globalAlpha = 1;
    }
    // chớp
    if (this.bolt) {
      g.strokeStyle = "#FFFFFF";
      g.lineWidth = px;
      g.beginPath();
      this.bolt.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      g.strokeStyle = "#BFD8FF";
      g.lineWidth = px * 2.5;
      g.globalAlpha = 0.35;
      g.stroke();
      g.globalAlpha = 1;
    }
    // mây: lớp xa + chim + lớp gần
    const cloudLayer = (n: number, par: number, sc: number, y0: number, y1: number, tint: string, a: number, seed: number) => {
      const span = W + 500;
      for (let i = 0; i < n; i++) {
        const raw = hash(i + seed) * span * 3 + this.t * (5 + hash(i + seed + 1) * 9) - cam * par;
        const cx = ((raw % span) + span) % span - 250;
        const cy = y0 + hash(i + seed + 2) * (y1 - y0);
        const s = Math.max(1, Math.round(px * sc * (0.7 + hash(i + seed + 4) * 0.6)));
        g.drawImage(tinted("cloud", hash(i + seed) > 0.5, tint, a), Math.round(cx), Math.round(cy), 33 * s, 12 * s);
      }
    };
    const cloudy = k !== "clear";
    cloudLayer(Math.round(P.clouds * 0.6) + 2, 0.08, 0.6, hz * 0.05, hz * 0.55, night ? "#1A2440" : cloudy ? P.cloud : "#DDEFFF", night ? 0.7 : cloudy ? 0.75 : 0.3, 11);
    if (!night && k !== "storm" && k !== "fog") {
      for (let f = 0; f < 2; f++) {
        const span = W + 600;
        const fx = ((((this.t * (30 + f * 12) + f * 900 - cam * 0.35) % span) + span) % span) - 300;
        const gs = Math.max(1, px - 2);
        for (let i = 0; i < 5; i++) {
          const up = Math.floor(this.t * 5 + i) % 2;
          g.drawImage(base(up ? "gull" : "gull2"), Math.round(fx - Math.abs(i - 2) * 22), Math.round(hz * (0.26 + f * 0.2) + Math.abs(i - 2) * 10), 15 * gs, 8 * gs);
        }
      }
    }
    cloudLayer(P.clouds, 0.18, 1, hz * 0.0, hz * 0.6, night ? "#3A4868" : cloudy ? P.cloud : "#FFFFFF", night ? 0.62 : cloudy ? P.cloudA : 0, 37);

    /* ---- chân trời ---- */
    const farX = (wx: number) => Math.round(wx - cam * 0.3);
    const haze = night ? "#0A1530" : P.sky[2];
    const hzC = (c: string, t: number) => dark(mix(c, haze, t), night ? 0.5 : 0);
    const isle = (wx: number, size: number, palms: number, seed: number) => {
      const x = farX(wx);
      const s = Math.max(2, px - 1);
      const wid = size * 8 * s;
      if (x < -wid - 60 || x > W + 60) return;
      g.fillStyle = hzC("#128C4A", 0.45);
      g.fillRect(x, hz - 4 * s, wid, 4 * s);
      g.fillRect(x + 3 * s, hz - 7 * s, wid - 6 * s, 3 * s);
      g.fillStyle = hzC("#E8C88A", 0.35);
      g.fillRect(x - 2 * s, hz - 2 * s, wid + 4 * s, 2 * s);
      for (let i = 0; i < palms; i++) {
        const tx = x + (6 + i * 9 + hash(seed + i) * 4) * s;
        const sway = Math.round(Math.sin(this.t * 1.2 + i) * (k === "storm" ? 2 : 1));
        g.fillStyle = hzC("#8B5A2B", 0.4);
        for (let j = 0; j < 9; j++) g.fillRect(tx + Math.round(j * 0.25) * s, hz - (7 + j) * s, s, s);
        g.fillStyle = hzC("#2ED573", 0.4);
        const top = hz - 16 * s;
        for (const [dx, dy] of [
          [-4, 1], [-3, 0], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, 0], [4, 1], [-5, 2], [5, 2], [0, 0],
        ])
          g.fillRect(tx + (dx + sway) * s + 2 * s, top + dy * s, s, s);
      }
    };
    isle(this.worldW * 0.05 + 320, 4, 3, 1);
    isle(this.worldW * 0.17 + 420, 3, 2, 7);
    isle(this.worldW * 0.27 + 260, 5, 4, 13);
    // hải đăng
    const lx = farX(60);
    if (lx > -300) {
      const s = Math.max(2, px - 1);
      g.fillStyle = dark("#5B6B7B", night ? 0.5 : 0.1);
      g.fillRect(lx - 20, hz - 10 * s, 64 * s, 10 * s);
      g.drawImage(tinted("lighthouse", false, haze, night ? 0.45 : 0.15), lx, hz - 50 * s, 43 * s, 40 * s);
      if (night || k === "storm" || k === "fog") {
        const an = Math.sin(this.t * 0.9);
        const ox = lx + 20 * s;
        const oy = hz - 46 * s;
        g.globalAlpha = 0.2;
        g.fillStyle = "#FFF6C8";
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(ox + an * 600, oy - 40);
        g.lineTo(ox + an * 600, oy + 50);
        g.fill();
        g.globalAlpha = 1;
        g.fillRect(ox - s, oy - s, 3 * s, 3 * s);
      }
    }
    // tàu buồm xa
    const shipX = ((this.t * 9 + 500) % (this.worldW * 0.45)) - 100;
    const sx2 = farX(shipX);
    if (sx2 > -80 && sx2 < W + 80) {
      const s = Math.max(1, px - 2);
      g.drawImage(tinted("ship", false, haze, night ? 0.6 : 0.35), sx2, hz - 22 * s + Math.round(Math.sin(this.t) * s), 30 * s, 26 * s);
      if (night) {
        g.fillStyle = "#FFD23F";
        g.fillRect(sx2 + 15 * s, hz - 6 * s, s, s);
      }
    }
    // cá voi phun nước
    const whx = farX(this.worldW * 0.22 + 700);
    const spout = Math.sin(this.t * 0.25);
    if (whx > -50 && whx < W + 50 && spout > 0.7) {
      const s = Math.max(2, px - 1);
      g.fillStyle = dark("#3E6FB0", night ? 0.5 : 0.25);
      g.fillRect(whx, hz - 2 * s, 18 * s, 3 * s);
      g.fillRect(whx + 15 * s, hz - 4 * s, 4 * s, 2 * s);
      g.fillStyle = "#E6F4FF";
      const hgt = Math.round((spout - 0.7) * 40);
      for (let i = 0; i < hgt; i++) g.fillRect(whx + 4 * s + Math.round(Math.sin(i + this.t * 6) * s), hz - 3 * s - i * s, s, s);
      g.fillRect(whx + 2 * s, hz - (3 + hgt) * s, 5 * s, s);
    }

    /* ---- dải biển xa ---- */
    g.fillStyle = P.farSea;
    g.fillRect(0, hz, W, S - hz + 30);
    for (let i = 0; i < 4; i++) {
      const y = hz + Math.round(((S - hz) * (i + 1)) / 5);
      g.fillStyle = i % 2 ? dark(P.farSea, 0.12) : light(P.farSea, 0.07);
      const per = px * 16;
      const off = (((cam * (0.35 + i * 0.12) + this.t * (8 + i * 5)) % per) + per) % per;
      for (let x = -off; x < W; x += per) g.fillRect(Math.round(x), y, px * (6 + i * 2), Math.max(1, px - 1));
    }
    // vệt nắng / trăng phản chiếu
    if (P.sun || (night && k !== "storm" && k !== "fog")) {
      const cx = (P.sun ? W * 0.82 + 11.5 * px : W * 0.8 + 8 * px) - cam * 0.03;
      g.fillStyle = night ? "#E6E9F5" : "#FFF6C8";
      g.globalAlpha = k === "cloudy" ? 0.5 : 0.9;
      for (let y = hz + px; y < S + 6; y += px * 2) {
        const wdt = (4 + ((y - hz) / Math.max(1, S - hz)) * 16) * px;
        if (Math.sin(this.t * 6 + y * 0.7) > -0.2) g.fillRect(Math.round(cx - wdt / 2 + Math.sin(this.t * 3 + y) * 3 * px), y, Math.round(wdt * (0.4 + hash(y) * 0.5)), Math.max(1, px - 1));
      }
      g.globalAlpha = 1;
    }
    // sóng sau
    const col = px * 2;
    g.fillStyle = mix(P.farSea, P.water[0], 0.5);
    for (let x = 0; x < W + col; x += col) {
      const y = Math.round((S - 6 * px + this.wave((x + cam) * 0.8 + 200) * 0.6) / px) * px;
      g.fillRect(x, y, col, S + 20 - y);
    }
    g.fillStyle = light(mix(P.farSea, P.water[0], 0.5), 0.25);
    for (let x = 0; x < W + col; x += col) {
      const y = Math.round((S - 6 * px + this.wave((x + cam) * 0.8 + 200) * 0.6) / px) * px;
      g.fillRect(x, y, col, Math.max(1, px - 1));
    }

    /* ---- khối nước ---- */
    const bands = P.water;
    const bh = (this.seabed - S) / bands.length;
    g.fillStyle = bands[0];
    for (let x = 0; x < W + col; x += col) {
      const y = Math.round(this.surf(x + cam) / px) * px;
      g.fillRect(x, y, col, Math.ceil(S + bh - y) + 1);
    }
    for (let i = 1; i < bands.length; i++) {
      const y = Math.round(S + i * bh);
      g.fillStyle = bands[i];
      g.fillRect(0, y, W, Math.ceil(bh) + 1);
      for (let x = (i * 7) % (px * 4); x < W; x += px * 4) g.fillRect(x, y - px, px * 2, px);
    }
    if (P.rays) {
      g.fillStyle = "rgba(255,255,255,0.07)";
      for (let i = 0; i < 7; i++) {
        const span = W + 500;
        const rx = ((((i * 330 - cam * 0.7) % span) + span) % span) - 150 + Math.sin(this.t * 0.4 + i) * 30;
        g.beginPath();
        g.moveTo(rx, S);
        g.lineTo(rx + 50 + hash(i) * 40, S);
        g.lineTo(rx + 230, this.seabed);
        g.lineTo(rx + 110, this.seabed);
        g.fill();
      }
    }
    if (!night) {
      g.fillStyle = "rgba(255,255,255,0.2)";
      for (let i = 0; i < 40; i++) {
        const span = W + 40;
        const x = ((((hash(i) * W * 2 - cam * 0.95 + Math.sin(this.t * 2 + i) * 12) % span) + span) % span) - 20;
        const y = S + 8 + hash(i + 9) * bh * 1.5;
        g.fillRect(Math.round(x), Math.round(y), px * (2 + Math.round(hash(i + 3) * 3)), Math.max(1, px - 2));
      }
    }

    /* ---- lớp nền dưới nước ---- */
    const bgC = dark(bands[5], 0.25);
    const bgPar = 0.55;
    g.fillStyle = bgC;
    for (let x = 0; x < W + col * 2; x += col * 2) {
      const wx = x + cam * bgPar;
      const hgt = (Math.sin(wx * 0.004) * 0.5 + Math.sin(wx * 0.011 + 1) * 0.3 + 0.9) * (this.seabed - S) * 0.28;
      g.fillRect(x, Math.round((this.seabed - hgt) / px) * px, col * 2, hgt + 4);
    }
    const whaleBX = ((this.t * 14 + 200) % (this.worldW * 0.6 + 900)) - 450;
    const wbx = Math.round(whaleBX - cam * bgPar);
    if (wbx > -450 && wbx < W + 50) {
      const s = Math.max(2, px - 1);
      g.globalAlpha = 0.55;
      g.drawImage(tinted("whale", true, bgC, 0.75), wbx, Math.round(S + (this.seabed - S) * 0.4 + Math.sin(this.t * 0.3) * 8), 96 * s, 32 * s);
      g.globalAlpha = 1;
    }
    g.fillStyle = dark(bands[6], 0.2);
    for (let i = 0; i < 18; i++) {
      const span = W + 100;
      const x = ((((hash(i + 40) * W * 3 - cam * bgPar) % span) + span) % span) - 50;
      const hgt = 10 + hash(i + 41) * 16;
      for (let j = 0; j < hgt; j++) g.fillRect(Math.round(x + Math.sin(this.t + j * 0.4 + i) * j * 0.5), this.seabed - j * px * 2, px * 2, px * 2);
    }

    /* ---- đáy biển ---- */
    g.fillStyle = night ? "#6B5B3E" : k === "storm" ? "#A8916A" : "#E8C88A";
    g.fillRect(0, this.seabed, W, H - this.seabed);
    g.fillStyle = night ? "#55472F" : "#C9A86A";
    for (let x = -(cam % (10 * px)); x < W; x += 10 * px) {
      const kx = Math.floor((x + cam) / (10 * px));
      g.fillRect(Math.round(x), this.seabed + px * 2 + Math.round(hash(kx) * 2) * px * 2, px * 5, px);
      if (hash(kx + 3) > 0.5) g.fillRect(Math.round(x + px * 4), this.seabed + px * 6 + Math.round(hash(kx + 4) * Math.max(0, H - this.seabed - px * 9)), px * 2, px);
    }
    const dpx = Math.max(2, px - 1);
    const wreckX = this.worldW * 0.68 - cam;
    if (wreckX > -400 && wreckX < W + 50) {
      g.drawImage(tinted("wreck", false, bands[7], 0.25), Math.round(wreckX), this.seabed - 26 * dpx, 70 * dpx, 30 * dpx);
      g.drawImage(base(Math.floor(this.t * 2) % 2 ? "octo" : "octo2"), Math.round(wreckX + 74 * dpx), this.seabed - 16 * dpx + Math.round(Math.sin(this.t * 2) * 2), 22 * dpx, 18 * dpx);
    }
    const chestX = this.worldW * 0.3 - cam;
    if (chestX > -100 && chestX < W + 50) g.drawImage(base("chest"), Math.round(chestX), this.seabed - 14 * dpx, 19 * dpx, 16 * dpx);
    const deco: SpriteName[] = ["coralPink", "rock", "anemone", "coralOrange", "starfish", "coralPurple", "crab", "anemone", "seahorse", "rock", "coralPink"];
    const step = 120;
    for (let kk = Math.floor(cam / step) - 1; kk <= Math.floor((cam + W) / step) + 1; kk++) {
      if (kk < 0) continue;
      const x = kk * step + hash(kk + 9) * 70 - cam;
      if (hash(kk + 77) > 0.45) {
        const segs = 8 + Math.floor(hash(kk + 78) * 14);
        for (let j = 0; j < segs; j++) {
          const bend = Math.sin(this.t * 1.1 + j * 0.35 + kk) * j * 0.55 * dpx * (k === "storm" ? 1.8 : 1);
          g.fillStyle = j % 3 === 0 ? "#2ED573" : "#128C4A";
          g.fillRect(Math.round(x + 30 + bend), this.seabed - (j + 1) * dpx * 3, dpx * 2, dpx * 3);
          if (j % 3 === 1) {
            g.fillStyle = "#7BE495";
            g.fillRect(Math.round(x + 30 + bend + (j % 2 ? dpx * 2 : -dpx * 2)), this.seabed - (j + 1) * dpx * 3, dpx * 2, dpx);
          }
        }
      }
      const name = deco[Math.floor(hash(kk) * deco.length)];
      let y = this.seabed - sh(name) * dpx + dpx * 2;
      if (name === "seahorse") y -= 26 + Math.sin(this.t * 1.5 + kk) * 8;
      if (name === "crab") {
        g.drawImage(base(Math.floor(this.t * 3) % 2 ? "crab" : "crab2"), Math.round(x + Math.sin(this.t * 0.7 + kk) * 26), y, 20 * dpx, 14 * dpx);
        continue;
      }
      const nm: SpriteName = name === "anemone" ? (Math.floor(this.t * 1.5 + kk) % 2 ? "anemone" : "anemone2") : name;
      g.drawImage(base(nm), Math.round(x), Math.round(y), sw(nm) * dpx, sh(nm) * dpx);
    }

    /* ---- sinh vật ---- */
    for (const f of this.fish) {
      if (f.role === "dolphin" && f.state === "air") continue;
      if (f === this.biter && (this.mode === "landing" || (this.mode === "paused" && this.modeBefore === "landing"))) continue;
      this.drawFish(f, cam);
    }
    if (night) {
      for (let i = 0; i < 50; i++) {
        const span = W + 40;
        const x = ((((hash(i + 200) * W * 2 - cam * 0.9 + Math.sin(this.t * 0.6 + i) * 20) % span) + span) % span) - 20;
        const y = S + 20 + hash(i + 201) * (this.seabed - S - 40);
        if (Math.sin(this.t * 2 + i * 1.7) > 0.2) {
          g.fillStyle = i % 3 ? "#7DF9FF" : "#B6FFDD";
          g.fillRect(Math.round(x), Math.round(y), Math.max(1, px - 2), Math.max(1, px - 2));
        }
      }
    }
    for (const q of this.parts) {
      if (q.screen || q.y < this.surf(q.x)) continue;
      g.globalAlpha = Math.min(1, (q.life / q.max) * 2);
      g.fillStyle = q.color;
      g.fillRect(Math.round(q.x - cam), Math.round(q.y), q.size, q.size);
    }
    g.globalAlpha = 1;

    /* ---- thuyền + ngư dân ---- */
    const a = this.tilt();
    const bx = this.boatX - cam;
    const by = this.surf(this.boatX) - px;
    g.fillStyle = "rgba(0,8,20,0.22)";
    g.fillRect(Math.round(bx - 40 * px), Math.round(this.surf(this.boatX) + 2 * px), 80 * px, px * 3);
    g.save();
    g.translate(Math.round(bx), Math.round(by));
    g.rotate(a);
    const ox = -(BOAT_W * px) / 2;
    const oy = -BOAT_WATER * px;
    g.drawImage(tinted("fisherBoat", this.facing < 0, "#0A1530", night ? 0.25 : k === "storm" ? 0.2 : 0), ox, oy, BOAT_W * px, BOAT_H * px);
    const lp = (sx: number, sy: number, w: number, h: number) => g.fillRect(ox + (this.facing > 0 ? sx : BOAT_W - sx - w) * px, oy + sy * px, w * px, h * px);
    if (k === "snow") {
      g.fillStyle = "#FFFFFF";
      lp(35, 0, 12, 1);
      lp(32, 1, 3, 1);
      lp(47, 1, 3, 1);
      lp(24, 10, 7, 1);
      lp(51, 10, 7, 1);
      lp(2, 40, 26, 1);
      lp(56, 40, 24, 1);
      lp(85, 15, 7, 1);
      lp(63, 32, 12, 1);
    }
    if (night || k === "storm" || k === "fog" || k === "rain") {
      const pulse = 0.85 + Math.sin(this.t * 7) * 0.08 + (Math.random() < 0.05 ? -0.2 : 0);
      g.fillStyle = "#FFD23F";
      for (let r = 4; r >= 1; r--) {
        g.globalAlpha = 0.08 * pulse * (5 - r);
        lp(LANTERN.x - r * 4, LANTERN.y - r * 4, r * 8, r * 8);
      }
      g.globalAlpha = 1;
    }
    g.restore();

    // cần câu + dây
    const hd = this.hand();
    const tip = this.rodTip();
    const rx0 = hd.x - cam - this.facing * 5 * px;
    const ry0 = hd.y + 4 * px;
    g.lineCap = "square";
    const bendX = (rx0 + tip.x - cam) / 2 + (this.mode === "fight" ? this.facing * this.tension * 14 : 0);
    const bendY = (ry0 + tip.y) / 2 + (this.mode === "fight" ? 10 + this.tension * 30 : 0);
    g.strokeStyle = "#000";
    g.lineWidth = px * 1.8;
    g.beginPath();
    g.moveTo(rx0, ry0);
    g.quadraticCurveTo(bendX, bendY, tip.x - cam, tip.y);
    g.stroke();
    g.strokeStyle = "#A86B35";
    g.lineWidth = px * 0.8;
    g.stroke();
    g.fillStyle = "#000";
    g.fillRect(hd.x - cam - this.facing * 3 * px - 2 * px, hd.y + px, 4 * px, 4 * px);
    g.fillStyle = "#DCE3EA";
    g.fillRect(hd.x - cam - this.facing * 3 * px - 1.5 * px, hd.y + 1.5 * px, 3 * px, 3 * px);
    g.fillStyle = "#000";
    const rr = Math.floor(this.t * (this.mode === "fight" && this.hold ? 20 : 2)) % 2;
    g.fillRect(hd.x - cam - this.facing * 3 * px - rr * px, hd.y + 2 * px, px, px);

    const before = this.mode === "paused" ? this.modeBefore : this.mode;
    const lineOut = before !== "idle" && before !== "paused";
    const landing = before === "landing";
    if (lineOut) {
      const hx = (landing && this.biter ? this.biter.x + (sw(this.biter.sprite) * this.fpx(this.biter)) / 2 : this.hook.x) - cam;
      const hy = landing && this.biter ? this.biter.y : this.hook.y;
      const tight = before === "fight" || before === "bite" || landing;
      g.strokeStyle = this.snapT > 0 ? "#E63946" : night ? "#DCE3EA" : "#FFFFFF";
      g.lineWidth = Math.max(1.5, px * 0.45);
      g.beginPath();
      g.moveTo(tip.x - cam, tip.y);
      g.quadraticCurveTo((tip.x - cam + hx) / 2, Math.max(tip.y, hy) - (tight ? 10 : -30), hx, hy);
      g.stroke();
      if (!landing) {
        g.fillStyle = "#5B6B7B";
        g.fillRect(hx - px, hy - px, px * 2, px * 3);
        if (!this.biter) {
          g.fillStyle = "#FF4D8D";
          g.fillRect(hx - px * 2, hy + px * 2 + Math.round(Math.sin(this.t * 6)) * px * 0.5, px * 4, px * 1.5);
        }
        if (before === "line" || before === "bite") {
          const fy = this.surf(this.hook.x) - 3 * px + (before === "bite" ? Math.round(Math.sin(this.t * 30)) * 2 * px + 2 * px : 0);
          g.fillStyle = "#000";
          g.fillRect(hx - 3 * px, fy - px, 6 * px, 7 * px);
          g.fillStyle = "#E63946";
          g.fillRect(hx - 2 * px, fy, 4 * px, 2.5 * px);
          g.fillStyle = "#FFFFFF";
          g.fillRect(hx - 2 * px, fy + 2.5 * px, 4 * px, 2.5 * px);
          if (night) {
            g.fillStyle = "#7DF9FF";
            g.fillRect(hx - px / 2, fy - 2 * px, px, px);
          }
        }
      }
    }
    if (landing && this.biter) this.drawFish(this.biter, cam);

    /* ---- sóng trước + bọt đỉnh sóng ---- */
    g.globalAlpha = 0.55;
    g.fillStyle = bands[0];
    for (let x = 0; x < W + col; x += col) g.fillRect(x, Math.round(this.surf(x + cam) / px) * px, col, px * 3);
    g.globalAlpha = 1;
    const foam = light(bands[0], 0.45);
    for (let x = 0; x < W + col; x += col) {
      const wx = x + cam;
      const yv = this.surf(wx);
      const y = Math.round(yv / px) * px;
      const crest = yv <= this.surf(wx - col) && yv <= this.surf(wx + col);
      g.fillStyle = crest ? "#FFFFFF" : foam;
      g.fillRect(x, y - (crest ? px : 0), col, px);
      if (crest && (k === "storm" || k === "rain") && Math.random() < 0.02) this.parts.push({ x: wx, y: yv - 2, vx: rnd(10, 60), vy: rnd(-140, -60), life: 0.5, max: 0.5, color: "#FFFFFF", size: px, grav: 500 });
    }
    for (const f of this.fish) if (f.role === "dolphin" && f.state === "air") this.drawFish(f, cam);

    /* ---- hạt trên không & màn hình ---- */
    for (const q of this.parts) {
      if (!q.screen && q.y >= this.surf(q.x)) continue;
      const x = q.screen ? q.x : q.x - cam;
      g.globalAlpha = q.screen ? (q.melt ? 0.9 : 0.5) : Math.min(1, (q.life / q.max) * 2);
      g.fillStyle = q.color;
      if (q.screen && !q.melt) g.fillRect(Math.round(x), Math.round(q.y), Math.max(1, px / 2), px * 4);
      else g.fillRect(Math.round(x), Math.round(q.y), q.size, q.size);
    }
    g.globalAlpha = 1;
    for (const q of this.parts) if (q.screen && q.y > H) q.life = 0;

    if (k === "fog") {
      // dải sương trôi: mỗi dải là nhiều hàng pixel dài ngắn khác nhau, mép bậc thang mềm
      g.fillStyle = night ? "rgb(150,160,180)" : "rgb(240,244,247)";
      const rowH = px * 2;
      for (let i = 0; i < 7; i++) {
        const span = W + 900;
        const cx = ((((hash(i + 300) * span + this.t * (8 + i * 4) - cam * (0.15 + i * 0.08)) % span) + span) % span) - 450;
        const cy = hz - 30 + hash(i + 301) * (this.seabed - hz) * 0.75;
        const len = W * (0.35 + hash(i + 302) * 0.35);
        for (let r = -3; r <= 3; r++) {
          const shrink = Math.abs(r) / 3.5;
          const wdt = len * (1 - shrink * shrink);
          g.globalAlpha = 0.07 + (1 - shrink) * 0.08;
          const off = Math.sin(this.t * 0.6 + r + i) * px * 3;
          g.fillRect(Math.round((cx - wdt / 2 + off) / px) * px, Math.round((cy + r * rowH) / px) * px, Math.round(wdt / px) * px, rowH);
        }
      }
      g.globalAlpha = 0.12;
      g.fillRect(0, hz - px * 6, W, S - hz + px * 6);
      g.globalAlpha = 1;
    }
    if (this.flash > 0) {
      g.fillStyle = `rgba(235,242,255,${this.flash * 0.45})`;
      g.fillRect(0, 0, W, H);
    }

    /* ---- HUD trong canvas ---- */
    if (this.mode === "bite") {
      const head = this.boatPt(HEAD.x - 30, 12);
      const s = 1 + Math.abs(Math.sin(this.t * 12)) * 0.12;
      const bw = Math.round(16 * px * s);
      const cx = head.x - cam;
      const x0 = Math.round(cx - bw / 2);
      const y0 = Math.round(head.y - bw / 2);
      g.fillStyle = "#000";
      g.fillRect(x0 - px, y0 - px, bw + 2 * px, bw + 2 * px);
      g.fillRect(this.facing > 0 ? x0 + bw : x0 - 3 * px, y0 + bw - 5 * px, 3 * px, 3 * px);
      g.fillStyle = "#FFD23F";
      g.fillRect(x0, y0, bw, bw);
      g.fillStyle = "#E63946";
      const bar = Math.round(3 * px);
      g.fillRect(Math.round(cx - bar / 2), y0 + 2 * px, bar, bw - 8 * px);
      g.fillRect(Math.round(cx - bar / 2), y0 + bw - 5 * px, bar, bar);
      g.fillStyle = "#000";
      g.fillRect(x0 - px, y0 + bw + 2 * px, bw + 2 * px, 2.5 * px);
      g.fillStyle = "#E63946";
      g.fillRect(x0, y0 + bw + 2.5 * px, bw * Math.max(0, this.biteT), 1.5 * px);
    }
    if (before === "fight") {
      const narrow = W < 560;
      const bw = narrow ? W - 128 : Math.min(380, W * 0.72);
      const x = narrow ? 12 : (W - bw) / 2;
      const y = narrow ? H - 86 : H - 66;
      g.fillStyle = "#000";
      g.fillRect(x - 4, y - 4, bw + 8, 26);
      g.fillStyle = "#FFF8E7";
      g.fillRect(x, y, bw, 18);
      g.fillStyle = "rgba(230,57,70,0.25)";
      g.fillRect(x + bw * 0.8, y, bw * 0.2, 18);
      const tn = clamp(this.tension, 0, 1);
      g.fillStyle = tn > 0.8 ? "#E63946" : tn > 0.55 ? "#FFD23F" : "#2ED573";
      g.fillRect(x, y, bw * tn, 18);
      const depth = Math.max(0, (this.hook.y - S) / 60).toFixed(1);
      const name = this.biter?.sp ? (this.zh ? this.biter.sp.zh : this.biter.sp.vi) : "";
      const label = this.zh ? `${name} · 鱼线张力 · 还有 ${depth} 米` : `${name} · Lực căng dây · còn ${depth} m`;
      g.font = "800 13px system-ui, sans-serif";
      if (narrow) g.font = "800 11px system-ui, sans-serif";
      const tw = Math.min(bw + 8, g.measureText(label).width + 20);
      const lx = x + bw / 2;
      g.fillStyle = "#000";
      g.fillRect(lx - tw / 2, y - 30, tw, 22);
      g.fillStyle = "#FFFFFF";
      g.textAlign = "center";
      g.fillText(label, lx, y - 14, tw - 10);
    }
    if (this.snapT > 0) {
      g.fillStyle = `rgba(230,57,70,${this.snapT})`;
      g.fillRect(0, 0, W, H);
    }
  }

  private drawFish(f: Fish, cam: number) {
    const fp = this.fpx(f);
    const w = sw(f.sprite) * fp;
    const h = sh(f.sprite) * fp;
    const x = Math.round(f.x - cam);
    if (x < -w - 20 || x > this.W + 20) return;
    const g = this.g;
    const d = this.depthOf(f.y + h / 2);
    const night = this.pal.night;
    const tintA = f.state === "air" ? 0 : Math.round((d * 0.45 + (night ? 0.25 : 0)) * 10) / 10;
    let sprite = f.sprite;
    if (f.role === "jelly" && Math.floor(this.t * 2 + f.phase) % 2) sprite = "jelly2";
    const img = tinted(sprite, f.dir > 0, this.pal.water[Math.min(7, Math.round(d * 7))], tintA);
    const wig = f.state === "hooked" && this.mode === "bite" ? Math.round(Math.sin(this.t * 16) * 0.6) * fp : 0;
    if (f.angle) {
      g.save();
      g.translate(x + w / 2, Math.round(f.y) + h / 2);
      g.rotate(f.angle);
      g.drawImage(img, -w / 2, -h / 2, w, h);
      g.restore();
    } else g.drawImage(img, x, Math.round(f.y) + wig, w, h);
    if ((f.role === "jelly" && night) || f.sprite === "angler") {
      const lx = f.sprite === "angler" ? (f.dir > 0 ? x + w - 4 * fp : x + 4 * fp) : x + w / 2;
      const ly = f.sprite === "angler" ? Math.round(f.y) + 2.5 * fp : Math.round(f.y) + 4 * fp;
      const p = 0.7 + Math.sin(this.t * 4 + f.phase) * 0.3;
      g.fillStyle = f.sprite === "angler" ? "#FFF6C8" : "#D6A2E8";
      for (let r = 3; r >= 1; r--) {
        g.globalAlpha = 0.1 * p * (4 - r);
        g.fillRect(lx - r * 3 * fp, ly - r * 3 * fp, r * 6 * fp, r * 6 * fp);
      }
      g.globalAlpha = 1;
    }
    if (f.sp?.rarity === "legendary" && Math.random() < 0.18) this.parts.push({ x: f.x + rnd(0, w), y: f.y + rnd(0, h), vx: 0, vy: -20, life: 0.7, max: 0.7, color: "#FFD23F", size: fp, grav: 0 });
  }
}
