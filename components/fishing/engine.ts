/**
 * Lõi game "Câu cá lấy may" — vẽ bằng canvas 2D (pixel art), không phụ thuộc React.
 * Thế giới rộng gấp ~3 màn hình, camera đi theo thuyền. Cá bơi thật; con nào cắn câu thì đúng con đó bị kéo lên.
 */
import { PAL, SPRITES, type SpriteName } from "@/components/pixel/sprites";

export type Rarity = "common" | "uncommon" | "rare" | "legendary";
export interface Species {
  id: SpriteName;
  vi: string;
  zh: string;
  rarity: Rarity;
  pts: number;
  /** khoảng độ sâu (0 = mặt nước, 1 = đáy) */
  depth: [number, number];
  speed: [number, number];
  /** sức kéo khi giằng co */
  str: number;
  scale: number;
  weight: number;
}

export const SPECIES: Species[] = [
  { id: "fishBlue", vi: "Cá xanh biển", zh: "蓝鳞鱼", rarity: "common", pts: 10, depth: [0.08, 0.55], speed: [55, 85], str: 0.55, scale: 1, weight: 24 },
  { id: "fishYellow", vi: "Cá vàng nhỏ", zh: "小黄鱼", rarity: "common", pts: 10, depth: [0.1, 0.6], speed: [60, 90], str: 0.5, scale: 1, weight: 24 },
  { id: "fishGreen", vi: "Cá rong lục", zh: "青藻鱼", rarity: "common", pts: 12, depth: [0.3, 0.8], speed: [45, 75], str: 0.6, scale: 1, weight: 18 },
  { id: "fishPink", vi: "Cá hồng", zh: "粉红鱼", rarity: "uncommon", pts: 20, depth: [0.35, 0.85], speed: [50, 80], str: 0.7, scale: 1.1, weight: 12 },
  { id: "clownfish", vi: "Cá hề", zh: "小丑鱼", rarity: "uncommon", pts: 25, depth: [0.6, 0.95], speed: [40, 65], str: 0.7, scale: 1, weight: 10 },
  { id: "tang", vi: "Cá đuôi gai xanh", zh: "蓝刺尾鱼", rarity: "uncommon", pts: 25, depth: [0.4, 0.9], speed: [60, 95], str: 0.8, scale: 1.1, weight: 9 },
  { id: "puffer", vi: "Cá nóc", zh: "河豚", rarity: "rare", pts: 40, depth: [0.5, 0.95], speed: [30, 45], str: 0.95, scale: 1.2, weight: 5 },
  { id: "carpGold", vi: "Cá chép vàng may mắn", zh: "幸运金鲤", rarity: "legendary", pts: 100, depth: [0.7, 0.97], speed: [45, 60], str: 1.15, scale: 1.7, weight: 2 },
];
export const RARITY_COLOR: Record<Rarity, string> = { common: "#DCE3EA", uncommon: "#2ED573", rare: "#1E90FF", legendary: "#FFD23F" };

export type Mode = "idle" | "cast" | "line" | "bite" | "fight" | "landing" | "paused";
export type GameEvent =
  | { type: "mode"; mode: Mode }
  | { type: "escaped" }
  | { type: "snapped" }
  | { type: "caught"; species: Species }
  | { type: "sound"; name: "cast" | "bite" | "reel" | "reveal" | "swim" };

/* ------------------------------ sprite cache ------------------------------ */
const cache = new Map<string, HTMLCanvasElement>();
function sprite(name: SpriteName, flip = false): HTMLCanvasElement {
  const key = `${name}:${flip ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = SPRITES[name] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const ch = r[x];
      if (ch === ".") continue;
      g.fillStyle = PAL[ch];
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  cache.set(key, cv);
  return cv;
}
const sw = (n: SpriteName) => Math.max(...(SPRITES[n] as readonly string[]).map((r) => r.length));
const sh = (n: SpriteName) => (SPRITES[n] as readonly string[]).length;

/* ------------------------------ tiện ích ------------------------------ */
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function pickSpecies(): Species {
  const total = SPECIES.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * total;
  for (const s of SPECIES) if ((r -= s.weight) <= 0) return s;
  return SPECIES[0];
}
// số ngẫu nhiên cố định theo vị trí (trang trí đáy biển không nhảy lung tung)
function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

interface Fish {
  sp: Species;
  x: number;
  y: number;
  baseY: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  state: "swim" | "curious" | "hooked" | "flee";
  timer: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
  grav: number;
}

const BOAT_W = 96;
const BOAT_WATER = 55; // hàng mép nước trong sprite thuyền
const HAND = { x: 58, y: 38 };

export class FishingEngine {
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private px = 4;
  private worldW = 2400;
  private surface = 300;
  private seabed = 700;
  private camX = 0;
  private t = 0;
  private last = 0;
  private raf = 0;
  private fish: Fish[] = [];
  private parts: Particle[] = [];
  private emit: (e: GameEvent) => void;

  // điều khiển
  left = false;
  right = false;
  private hold = false;
  private pressed = false;

  // thuyền & câu
  private boatX = 600;
  private vx = 0;
  private facing: 1 | -1 = 1;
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
  private flashT = 0;
  private rodKick = 0;
  private zh = false;

  constructor(cv: HTMLCanvasElement, emit: (e: GameEvent) => void) {
    this.cv = cv;
    this.g = cv.getContext("2d")!;
    this.emit = emit;
    this.resize();
    this.boatX = this.worldW * 0.42;
    for (let i = 0; i < Math.round(this.worldW / 150); i++) this.spawn(true);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  setLang(zh: boolean) {
    this.zh = zh;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = Math.max(320, r.width);
    this.H = Math.max(360, r.height);
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    // cỡ "điểm ảnh": thuyền không quá 30% chiều cao, vừa bề ngang
    this.px = this.W < 560 ? 2 : this.W < 1000 ? 3 : 4;
    while (this.px > 2 && 66 * this.px > this.H * 0.34) this.px--;
    const old = this.worldW;
    this.worldW = Math.max(this.W * 3, 2200);
    this.surface = Math.round(this.H * (this.W < 560 ? 0.4 : 0.44));
    this.seabed = this.H - Math.max(26, Math.round(this.H * 0.06));
    if (old !== this.worldW) {
      this.boatX = clamp(this.boatX * (this.worldW / old), 120, this.worldW - 120);
      this.fish.forEach((f) => (f.x = f.x * (this.worldW / old)));
    }
    this.fish.forEach((f) => (f.baseY = this.depthY(this.depthOf(f))));
  }

  private depthOf(f: Fish) {
    return (f.baseY - this.surface) / Math.max(1, this.seabed - this.surface - 40);
  }
  private depthY(d: number) {
    return this.surface + 24 + d * (this.seabed - this.surface - 64);
  }

  private spawn(anywhere: boolean) {
    const sp = pickSpecies();
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const y = this.depthY(rnd(sp.depth[0], sp.depth[1]));
    const fx = anywhere ? rnd(40, this.worldW - 40) : dir > 0 ? -60 : this.worldW + 60;
    this.fish.push({ sp, x: fx, y, baseY: y, dir, speed: rnd(sp.speed[0], sp.speed[1]), phase: rnd(0, 6), state: "swim", timer: 0 });
  }

  /** Nút hành động: Enter / Space / nút Câu */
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

  /* --------------------------- toạ độ cần câu --------------------------- */
  private boatLeft() {
    return this.boatX - (BOAT_W * this.px) / 2;
  }
  private bob() {
    return Math.round(Math.sin(this.t * 1.8) * 1.2) * this.px;
  }
  private boatTop() {
    return this.surface - BOAT_WATER * this.px + this.bob();
  }
  private hand() {
    const hx = this.facing > 0 ? HAND.x : BOAT_W - HAND.x;
    return { x: this.boatLeft() + hx * this.px, y: this.boatTop() + HAND.y * this.px };
  }
  private rodTip() {
    const h = this.hand();
    const len = 64 * this.px;
    let ang = -52;
    if (this.mode === "cast") ang = this.hook.t < 0.25 ? -52 - 70 * (this.hook.t / 0.25) : -122 + 92 * Math.min(1, (this.hook.t - 0.25) / 0.2);
    if (this.mode === "bite") ang = -30 + Math.sin(this.t * 40) * 6;
    if (this.mode === "fight") ang = -28 - (this.hold ? 14 : 0) + Math.sin(this.t * 30) * this.tension * 5;
    if (this.mode === "line") ang = -40;
    ang -= this.rodKick * 25;
    const a = (ang * Math.PI) / 180;
    return { x: h.x + Math.cos(a) * len * this.facing, y: h.y + Math.sin(a) * len };
  }

  /* ------------------------------ cập nhật ------------------------------ */
  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode !== "paused") this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private update(dt: number) {
    this.t += dt;
    const pressed = this.pressed;
    this.pressed = false;
    this.rodKick = Math.max(0, this.rodKick - dt * 4);
    this.flashT = Math.max(0, this.flashT - dt);

    // thuyền: chỉ chèo được khi chưa thả câu
    const canMove = this.mode === "idle";
    const acc = 900;
    if (canMove && this.left) {
      this.vx -= acc * dt;
      this.facing = -1;
    }
    if (canMove && this.right) {
      this.vx += acc * dt;
      this.facing = 1;
    }
    if (!canMove || (!this.left && !this.right)) this.vx *= Math.pow(0.08, dt);
    this.vx = clamp(this.vx, -240, 240);
    const margin = (BOAT_W * this.px) / 2 + 20;
    this.boatX = clamp(this.boatX + this.vx * dt, margin, this.worldW - margin);
    if (this.boatX === margin || this.boatX === this.worldW - margin) this.vx = 0;
    if (Math.abs(this.vx) > 60 && Math.random() < dt * 30) {
      const bx = this.boatX - Math.sign(this.vx) * (BOAT_W * this.px) * 0.45;
      this.parts.push({ x: bx, y: this.surface - 2, vx: -this.vx * 0.2 + rnd(-20, 20), vy: rnd(-60, -20), life: 0.6, color: "#FFFFFF", size: this.px, grav: 260 });
    }

    // camera
    const target = clamp(this.boatX - this.W / 2, 0, this.worldW - this.W);
    const focus = this.mode === "line" || this.mode === "bite" || this.mode === "fight" ? clamp((this.boatX + this.hook.x) / 2 - this.W / 2, 0, this.worldW - this.W) : target;
    this.camX += (focus - this.camX) * Math.min(1, dt * 4);

    this.updateFish(dt);

    switch (this.mode) {
      case "idle":
        if (pressed) this.cast();
        break;
      case "cast": {
        this.hook.t += dt / 0.7;
        const tip = this.rodTip();
        if (this.hook.t < 0.45) {
          this.hook.x = tip.x;
          this.hook.y = tip.y;
          this.hook.sx = tip.x;
          this.hook.sy = tip.y;
        } else {
          const p = Math.min(1, (this.hook.t - 0.45) / 0.55);
          this.hook.x = this.hook.sx + (this.hook.tx - this.hook.sx) * p;
          this.hook.y = this.hook.sy + (this.surface - this.hook.sy) * p - Math.sin(p * Math.PI) * 120;
        }
        if (this.hook.t >= 1) {
          this.hook.y = this.surface + 2;
          this.splash(this.hook.x, this.surface, 10, "#FFFFFF");
          this.setMode("line");
        }
        break;
      }
      case "line": {
        if (this.hold) this.hook.y -= 150 * dt;
        else this.hook.y += 70 * dt;
        this.hook.y = Math.min(this.hook.y, this.seabed - 14);
        // thu dây thì móc trôi dần về phía thuyền
        if (this.hold) this.hook.x += (this.hand().x + this.facing * 30 - this.hook.x) * dt * 0.4;
        if (this.hook.y <= this.surface) {
          this.hook.y = this.surface;
          this.curious && (this.curious.state = "swim");
          this.curious = null;
          this.setMode("idle");
        }
        break;
      }
      case "bite": {
        this.biteT -= dt;
        if (this.biter) this.attach(this.biter, Math.sin(this.t * 35) * 3);
        if (pressed) {
          this.rodKick = 1;
          this.tension = 0.25;
          this.stamina = 1;
          this.surge = 0;
          this.surgeIn = rnd(1, 2);
          this.emit({ type: "sound", name: "reel" });
          this.setMode("fight");
        } else if (this.biteT <= 0) {
          this.loseFish();
          this.emit({ type: "escaped" });
          this.setMode("line");
        }
        break;
      }
      case "fight": {
        const f = this.biter!;
        const str = f.sp.str;
        this.surgeIn -= dt;
        if (this.surgeIn <= 0) {
          this.surge = rnd(0.5, 0.9);
          this.surgeIn = rnd(1.4, 2.8);
        }
        this.surge = Math.max(0, this.surge - dt);
        const pull = str * (this.surge > 0 ? 1.8 : 1) * (0.35 + 0.65 * this.stamina);
        if (this.hold) {
          this.hook.y -= 82 * (1 - 0.35 * Math.min(1, pull)) * dt;
          this.tension += (0.2 + 0.42 * pull) * dt;
          this.stamina = Math.max(0, this.stamina - (0.1 / str) * dt);
        } else {
          this.hook.y += 34 * pull * dt;
          this.tension -= 0.6 * dt;
          this.stamina = Math.max(0, this.stamina - (0.03 / str) * dt);
        }
        this.tension = clamp(this.tension, 0, 1.05);
        this.hook.y = Math.min(this.hook.y, this.seabed - 14);
        // cá giằng ngang
        const hx = this.hand().x;
        this.hook.x += Math.sin(this.t * 1.7 + f.phase) * 60 * pull * dt;
        this.hook.x = clamp(this.hook.x, hx - 260, hx + 260);
        f.dir = Math.cos(this.t * 1.7 + f.phase) > 0 ? 1 : -1;
        this.attach(f, Math.sin(this.t * 25) * 2);
        if (Math.random() < dt * 6) this.parts.push({ x: this.hook.x, y: this.hook.y, vx: rnd(-10, 10), vy: rnd(-40, -20), life: 1.2, color: "#9FEFFF", size: this.px, grav: -10 });
        if (this.tension >= 1) {
          this.loseFish(true);
          this.emit({ type: "snapped" });
          this.flashT = 0.3;
          this.setMode("idle");
        } else if (this.hook.y <= this.surface + 4) {
          this.landT = 0;
          this.hook.sx = this.hook.x;
          this.splash(this.hook.x, this.surface, 18, "#FFFFFF");
          this.emit({ type: "sound", name: "reveal" });
          this.setMode("landing");
        }
        break;
      }
      case "landing": {
        this.landT += dt / 0.9;
        const f = this.biter!;
        const p = Math.min(1, this.landT);
        const bx = this.boatLeft() + (this.facing > 0 ? 69 : BOAT_W - 69) * this.px;
        const by = this.boatTop() + 30 * this.px;
        f.x = this.hook.sx + (bx - this.hook.sx) * p - (sw(f.sp.id) * this.fpx(f)) / 2;
        f.y = this.surface + (by - this.surface) * p - Math.sin(p * Math.PI) * 160;
        f.dir = bx > this.hook.sx ? 1 : -1;
        if (p >= 1) {
          this.splash(bx, by, 10, f.sp.rarity === "legendary" ? "#FFD23F" : "#9FEFFF");
          this.fish = this.fish.filter((x) => x !== f);
          this.biter = null;
          this.spawn(false);
          this.setMode("idle");
          this.emit({ type: "caught", species: f.sp });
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
    }
    if (Math.random() < dt * 3) this.parts.push({ x: this.camX + rnd(0, this.W), y: this.seabed - 6, vx: 0, vy: rnd(-40, -25), life: 6, color: "#9FEFFF", size: Math.max(2, this.px - 1), grav: 0 });
  }

  private cast() {
    this.hook.t = 0;
    this.hook.tx = this.hand().x + this.facing * rnd(150, 200) * (this.px / 3);
    this.hook.tx = clamp(this.hook.tx, 20, this.worldW - 20);
    this.vx = 0;
    this.emit({ type: "sound", name: "cast" });
    this.setMode("cast");
  }

  private fpx(f: Fish) {
    return Math.max(2, Math.round((this.px - 1) * f.sp.scale));
  }
  /** đặt cá sao cho miệng cá ngậm đúng lưỡi câu */
  private attach(f: Fish, jitter: number) {
    const w = sw(f.sp.id) * this.fpx(f);
    const h = sh(f.sp.id) * this.fpx(f);
    f.x = f.dir < 0 ? this.hook.x - this.fpx(f) : this.hook.x - w + this.fpx(f);
    f.y = this.hook.y - h / 2 + jitter;
  }

  private loseFish(snap = false) {
    const f = this.biter || this.curious;
    if (f) {
      f.state = "flee";
      f.dir = f.x + 10 > this.hook.x ? 1 : -1;
      f.speed = f.sp.speed[1] * 2.6;
      f.timer = 3;
    }
    this.biter = null;
    this.curious = null;
    if (snap) {
      this.hook.y = this.surface;
      this.tension = 0;
    }
  }

  private updateFish(dt: number) {
    const hookIn = this.mode === "line" && this.hook.y > this.surface + 10;
    for (const f of this.fish) {
      const fp = this.fpx(f);
      const w = sw(f.sp.id) * fp;
      const mouthX = f.dir < 0 ? f.x : f.x + w;
      const mouthY = f.y + (sh(f.sp.id) * fp) / 2;
      if (f.state === "hooked") continue;
      if (f.state === "flee") {
        f.x += f.dir * f.speed * dt;
        f.timer -= dt;
        if (f.timer <= 0) {
          f.state = "swim";
          f.speed = rnd(f.sp.speed[0], f.sp.speed[1]);
        }
      } else if (f.state === "curious") {
        if (!hookIn) {
          f.state = "swim";
          this.curious = null;
          continue;
        }
        const dx = this.hook.x - mouthX;
        const dy = this.hook.y - mouthY;
        f.dir = dx > 0 ? 1 : -1;
        const d = Math.hypot(dx, dy) || 1;
        // lao tới đớp mồi: nhanh hơn tốc độ mồi chìm
        const v = Math.max(f.speed * 1.3, 110);
        f.x += (dx / d) * v * dt;
        f.y += (dy / d) * v * dt;
        f.timer -= dt;
        if (d < 10) {
          // cắn câu!
          f.state = "hooked";
          this.curious = null;
          this.biter = f;
          this.biteT = f.sp.rarity === "legendary" ? 0.75 : f.sp.rarity === "rare" ? 0.85 : 1;
          this.emit({ type: "sound", name: "bite" });
          this.setMode("bite");
        } else if (f.timer <= 0 || this.hold) {
          // mất hứng (thu dây giật cục cũng làm cá sợ)
          f.state = "flee";
          f.dir = (dx > 0 ? -1 : 1) as 1 | -1;
          f.timer = 1.2;
          this.curious = null;
        }
      } else {
        f.x += f.dir * f.speed * dt;
        f.y = f.baseY + Math.sin(this.t * 1.3 + f.phase) * 10;
        if (Math.random() < dt * 0.05) f.dir = -f.dir as 1 | -1;
        // tò mò khi mồi ở gần, cá đang hướng về phía mồi
        if (hookIn && !this.curious) {
          const dx = this.hook.x - mouthX;
          const dy = this.hook.y - mouthY;
          if (Math.abs(dx) < 170 && Math.abs(dy) < 80 && Math.sign(dx) === f.dir && Math.random() < dt * 1.4) {
            f.state = "curious";
            f.timer = 5;
            this.curious = f;
          }
        }
      }
      if (f.state !== "curious" && Math.abs(f.y - f.baseY) > 2 && f.state === "flee") f.y += (f.baseY - f.y) * dt;
      if (f.x < -80 || f.x > this.worldW + 80) {
        if (f.state === "flee") f.state = "swim";
        f.dir = (f.x < 0 ? 1 : -1) as 1 | -1;
      }
    }
  }

  private splash(x: number, y: number, n: number, color: string) {
    for (let i = 0; i < n; i++)
      this.parts.push({ x, y, vx: rnd(-90, 90), vy: rnd(-220, -80), life: rnd(0.5, 0.9), color: Math.random() < 0.3 ? "#9FEFFF" : color, size: this.px + (Math.random() < 0.3 ? this.px : 0), grav: 520 });
  }

  /* -------------------------------- vẽ -------------------------------- */
  private draw() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    const { W, H, px } = this;
    const cam = Math.round(this.camX);
    const S = this.surface;

    // trời (dải màu phẳng)
    g.fillStyle = "#8FD3FF";
    g.fillRect(0, 0, W, S);
    g.fillStyle = "#A8DEFF";
    g.fillRect(0, S * 0.62, W, S * 0.38);
    g.fillStyle = "#C4E9FF";
    g.fillRect(0, S * 0.86, W, S * 0.14);
    // mặt trời + mây + chim (thị sai)
    g.drawImage(sprite("sun"), Math.round(W * 0.84 - cam * 0.03), Math.round(S * 0.12), 23 * px, 24 * px);
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 520 + this.t * 8 - cam * 0.3) % (this.worldW * 0.6 + 400)) - 200;
      g.drawImage(sprite("cloud"), Math.round(cx), Math.round(S * (0.1 + 0.12 * (i % 3))), 33 * px, 12 * px);
    }
    for (let i = 0; i < 3; i++) {
      const gx = ((i * 700 + this.t * 40 - cam * 0.5) % (W + 300)) - 100;
      g.drawImage(sprite(Math.floor(this.t * 4 + i) % 2 ? "gull" : "gull2"), Math.round(gx), Math.round(S * (0.22 + 0.1 * i)), 15 * Math.max(2, px - 1), 8 * Math.max(2, px - 1));
    }
    // hải đăng ở đầu thế giới
    const lx = Math.round(40 - cam * 0.6);
    if (lx > -200) {
      g.fillStyle = "#2ED573";
      g.fillRect(lx - 20, S - 10 * px, 70 * px, 10 * px);
      g.drawImage(sprite("lighthouse"), lx, S - 50 * px, 43 * px, 40 * px);
    }
    // đảo xa ở cuối thế giới
    const ix = Math.round(this.worldW * 0.6 + 200 - cam * 0.6);
    if (ix < W + 100) {
      g.fillStyle = "#128C4A";
      g.fillRect(ix, S - 8 * px, 60 * px, 8 * px);
      g.fillRect(ix + 10 * px, S - 14 * px, 30 * px, 6 * px);
    }

    // nước: các dải độ sâu
    const bands = ["#3BA4FF", "#1E90FF", "#1877D8", "#1363BC", "#0E4FA0"];
    const bh = (this.seabed - S) / bands.length;
    bands.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(0, Math.round(S + i * bh), W, Math.ceil(bh) + 1);
    });
    // tia sáng dưới nước
    g.fillStyle = "rgba(255,255,255,0.06)";
    for (let i = 0; i < 6; i++) {
      const rx = ((i * 380 - cam * 0.8) % (W + 400)) - 100;
      g.beginPath();
      g.moveTo(rx, S);
      g.lineTo(rx + 60, S);
      g.lineTo(rx + 160, this.seabed);
      g.lineTo(rx + 70, this.seabed);
      g.fill();
    }
    // đáy cát + trang trí
    g.fillStyle = "#E8C88A";
    g.fillRect(0, this.seabed, W, H - this.seabed);
    g.fillStyle = "#C9A86A";
    for (let x = -(cam % (8 * px)); x < W; x += 8 * px) {
      const k = Math.floor((x + cam) / (8 * px));
      if (hash(k) > 0.55) g.fillRect(Math.round(x), this.seabed + px * 2 + Math.round(hash(k + 3) * (H - this.seabed - px * 4)), px * 2, px);
    }
    const deco: SpriteName[] = ["weed", "coralPink", "rock", "weed2", "coralOrange", "starfish", "coralPurple", "weed", "crab", "chest", "seahorse"];
    const step = 150;
    for (let k = Math.floor(cam / step) - 1; k <= Math.floor((cam + W) / step) + 1; k++) {
      if (k < 0) continue;
      const name = deco[Math.floor(hash(k) * deco.length)];
      const dpx = Math.max(2, px - 1);
      const x = k * step + hash(k + 9) * 90 - cam;
      let y = this.seabed - sh(name) * dpx + dpx * 2;
      if (name === "weed" || name === "weed2") {
        const sway = Math.floor(this.t * 2 + k) % 2 ? "weed" : "weed2";
        g.drawImage(sprite(sway), Math.round(x), y, sw(sway) * dpx, sh(sway) * dpx);
        continue;
      }
      if (name === "seahorse") y -= 30;
      if (name === "crab") {
        const cx2 = x + Math.sin(this.t * 0.8 + k) * 20;
        g.drawImage(sprite(Math.floor(this.t * 3) % 2 ? "crab" : "crab2"), Math.round(cx2), y, sw("crab") * dpx, sh("crab") * dpx);
        continue;
      }
      g.drawImage(sprite(name), Math.round(x), y, sw(name) * dpx, sh(name) * dpx);
    }

    // cá
    for (const f of this.fish) {
      if (f === this.biter && this.mode === "landing") continue;
      this.drawFish(f, cam);
    }

    // thuyền + ngư dân
    const bl = Math.round(this.boatLeft() - cam);
    const bt = this.boatTop();
    g.fillStyle = "rgba(11,61,145,0.45)";
    g.fillRect(bl + 8 * px, S + 2, 80 * px, px * 2);
    g.drawImage(sprite("fisherBoat", this.facing < 0), bl, bt, BOAT_W * px, 66 * px);

    // cần câu + dây
    const hd = this.hand();
    const tip = this.rodTip();
    const rx0 = hd.x - cam - this.facing * 5 * px;
    const ry0 = hd.y + 4 * px;
    g.lineCap = "square";
    g.strokeStyle = "#000";
    g.lineWidth = px * 1.8;
    g.beginPath();
    g.moveTo(rx0, ry0);
    g.lineTo(tip.x - cam, tip.y);
    g.stroke();
    g.strokeStyle = "#A86B35";
    g.lineWidth = px * 0.8;
    g.stroke();
    g.fillStyle = "#000";
    g.fillRect(hd.x - cam - this.facing * 3 * px - 2 * px, hd.y + px, 4 * px, 4 * px);
    g.fillStyle = "#DCE3EA";
    g.fillRect(hd.x - cam - this.facing * 3 * px - 1.5 * px, hd.y + 1.5 * px, 3 * px, 3 * px);

    const lineOut = this.mode !== "idle" && this.mode !== "paused" ? true : this.mode === "paused" && this.modeBefore !== "idle";
    if (lineOut || this.mode === "landing") {
      const hx = (this.mode === "landing" && this.biter ? this.biter.x + (sw(this.biter.sp.id) * this.fpx(this.biter)) / 2 : this.hook.x) - cam;
      const hy = this.mode === "landing" && this.biter ? this.biter.y : this.hook.y;
      const tight = this.mode === "fight" || this.mode === "bite" || this.mode === "landing";
      g.strokeStyle = this.flashT > 0 ? "#E63946" : "#FFFFFF";
      g.lineWidth = Math.max(1.5, px * 0.45);
      g.beginPath();
      g.moveTo(tip.x - cam, tip.y);
      const mx = (tip.x - cam + hx) / 2;
      const my = Math.max(tip.y, hy) - (tight ? 10 : -30);
      g.quadraticCurveTo(mx, my, hx, hy);
      g.stroke();
      if (this.mode !== "landing") {
        // lưỡi câu + mồi giun
        g.fillStyle = "#5B6B7B";
        g.fillRect(hx - px, hy - px, px * 2, px * 3);
        if (!this.biter) {
          g.fillStyle = "#FF4D8D";
          g.fillRect(hx - px * 2, hy + px * 2 + Math.round(Math.sin(this.t * 6)) * px * 0.5, px * 4, px * 1.5);
        }
        // phao trên mặt nước khi mồi đã chìm
        if (this.mode === "line" || this.mode === "bite") {
          const by = S - 3 * px + (this.mode === "bite" ? Math.round(Math.sin(this.t * 30)) * 2 * px : Math.round(Math.sin(this.t * 3)) * px * 0.5);
          g.fillStyle = "#000";
          g.fillRect(hx - 3 * px, by - px, 6 * px, 7 * px);
          g.fillStyle = "#E63946";
          g.fillRect(hx - 2 * px, by, 4 * px, 2.5 * px);
          g.fillStyle = "#FFFFFF";
          g.fillRect(hx - 2 * px, by + 2.5 * px, 4 * px, 2.5 * px);
        }
      }
    }
    if (this.mode === "landing" && this.biter) this.drawFish(this.biter, cam);

    // sóng mặt nước (dải răng cưa trắng chạy)
    g.fillStyle = "#FFFFFF";
    const seg = 12 * px;
    const off = (cam + this.t * 24) % seg;
    for (let x = -off; x < W; x += seg) {
      const up = Math.floor((x + cam + this.t * 24) / seg) % 2 === 0;
      g.fillRect(Math.round(x), S - (up ? px : 0), seg * 0.55, px);
    }
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(0, S + px, W, px);

    // hạt
    for (const q of this.parts) {
      g.fillStyle = q.color;
      g.globalAlpha = Math.min(1, q.life * 2);
      g.fillRect(Math.round(q.x - cam), Math.round(q.y), q.size, q.size);
    }
    g.globalAlpha = 1;

    // "!" khi cá cắn câu: bong bóng thoại cạnh đầu ông ngư dân (không bị tiêu đề che)
    if (this.mode === "bite") {
      const s = 1 + Math.abs(Math.sin(this.t * 12)) * 0.12;
      const bw = Math.round(16 * px * s);
      const cx = this.boatLeft() + (this.facing > 0 ? 41 - 30 : BOAT_W - 41 + 30) * px - cam;
      const cy = bt + 12 * px;
      const x0 = Math.round(cx - bw / 2);
      const y0 = Math.round(cy - bw / 2);
      g.fillStyle = "#000";
      g.fillRect(x0 - px, y0 - px, bw + 2 * px, bw + 2 * px);
      // đuôi bong bóng hướng về đầu
      const tx = this.facing > 0 ? x0 + bw : x0 - 3 * px;
      g.fillRect(tx, y0 + bw - 5 * px, 3 * px, 3 * px);
      g.fillStyle = "#FFD23F";
      g.fillRect(x0, y0, bw, bw);
      g.fillStyle = "#E63946";
      const bar = Math.round(3 * px);
      g.fillRect(Math.round(cx - bar / 2), y0 + 2 * px, bar, bw - 8 * px);
      g.fillRect(Math.round(cx - bar / 2), y0 + bw - 5 * px, bar, bar);
      // thanh đếm thời gian giật cần
      g.fillStyle = "#000";
      g.fillRect(x0 - px, y0 + bw + 2 * px, bw + 2 * px, 2.5 * px);
      g.fillStyle = "#E63946";
      g.fillRect(x0, y0 + bw + 2.5 * px, bw * Math.max(0, this.biteT), 1.5 * px);
    }

    // thanh lực căng dây khi kéo cá
    if (this.mode === "fight" || (this.mode === "paused" && this.modeBefore === "fight")) {
      const bw = Math.min(380, W * 0.72);
      const x = (W - bw) / 2;
      const y = H - 64;
      g.fillStyle = "#000";
      g.fillRect(x - 4, y - 4, bw + 8, 26);
      g.fillStyle = "#FFF8E7";
      g.fillRect(x, y, bw, 18);
      g.fillStyle = "rgba(230,57,70,0.25)";
      g.fillRect(x + bw * 0.8, y, bw * 0.2, 18);
      const tn = clamp(this.tension, 0, 1);
      g.fillStyle = tn > 0.8 ? "#E63946" : tn > 0.55 ? "#FFD23F" : "#2ED573";
      g.fillRect(x, y, bw * tn, 18);
      g.fillStyle = "#0D1B2A";
      g.font = "800 13px system-ui, sans-serif";
      g.textAlign = "center";
      const depth = Math.max(0, (this.hook.y - S) / 60).toFixed(1);
      const label = this.zh ? `鱼线张力 · 还有 ${depth} 米` : `Lực căng dây · còn ${depth} m`;
      g.fillStyle = "#000";
      g.fillRect(W / 2 - 110, y - 30, 220, 22);
      g.fillStyle = "#FFFFFF";
      g.fillText(label, W / 2, y - 14);
    }
    if (this.flashT > 0) {
      g.fillStyle = `rgba(230,57,70,${this.flashT})`;
      g.fillRect(0, 0, W, H);
    }
  }

  private drawFish(f: Fish, cam: number) {
    const fp = this.fpx(f);
    const w = sw(f.sp.id) * fp;
    const h = sh(f.sp.id) * fp;
    const x = Math.round(f.x - cam);
    if (x < -w - 10 || x > this.W + 10) return;
    // cá đuôi vẫy: so le 1 điểm ảnh theo nhịp
    const wig = f.state === "hooked" ? Math.round(Math.sin(this.t * 30)) * fp : Math.round(Math.sin(this.t * 6 + f.phase)) * 0;
    this.g.drawImage(sprite(f.sp.id, f.dir > 0), x, Math.round(f.y) + wig, w, h);
    if (f.sp.rarity === "legendary" && Math.random() < 0.15) this.parts.push({ x: f.x + rnd(0, w), y: f.y + rnd(0, h), vx: 0, vy: -20, life: 0.6, color: "#FFD23F", size: fp, grav: 0 });
  }
}
