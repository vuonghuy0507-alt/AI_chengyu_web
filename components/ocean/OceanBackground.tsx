"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { skyPhase, type SkyPhase } from "@/lib/sky";
import { Sprite, spriteSize } from "../pixel/Pixel";
import type { SpriteName } from "../pixel/sprites";

/* ==========================================================================
   Nền biển động phong cách pixel (dựng lại theo ảnh tham chiếu của nhóm):
   - trên mặt nước: trời đổi màu theo giờ, mặt trời/trăng, mây trôi, hải âu vỗ cánh, đảo hải đăng
   - dưới nước: tia nắng, đàn cá bơi, cá heo, cá đuối, rùa, sứa, cá ngựa, cá nóc,
     bong bóng, đáy cát có san hô, rong lắc, rương báu lấp lánh, cua bò
   Không dùng gradient: các dải màu phẳng nối với nhau bằng dải "dither" caro.
   ========================================================================== */

const SKY_BANDS: Record<SkyPhase, string[]> = {
  dawn: ["#7FC1FF", "#B9C8F5", "#FFC9A8", "#FFE38A"],
  day: ["#4FB4FF", "#7EC8FF", "#A6DAFF", "#CDEBFF"],
  dusk: ["#4B4FC4", "#8A5FBF", "#D9739B", "#FF9E5E"],
  night: ["#0D1B2A", "#12233F", "#182E55", "#1F3A6B"],
};
const SEA_BANDS: Record<SkyPhase, string[]> = {
  dawn: ["#5CC8FF", "#38B6FF", "#1E90FF", "#1A7BE0", "#156AC4", "#1257A6", "#0B3D91"],
  day: ["#5CC8FF", "#38B6FF", "#1E90FF", "#1A7BE0", "#156AC4", "#1257A6", "#0B3D91"],
  dusk: ["#3FA6E8", "#2B8FDA", "#1E78C8", "#1866B0", "#145696", "#10467E", "#0B3466"],
  night: ["#1B4F8F", "#17447D", "#13396B", "#102F5A", "#0D264B", "#0B1E3D", "#081630"],
};

const dither = (a: string, b: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' shape-rendering='crispEdges'><rect width='8' height='8' fill='${a}'/><path fill='${b}' d='M0 4h4v4H0zM4 0h4v4H4z'/></svg>`
  )}")`;

/** Các dải màu phẳng + dải caro chuyển tiếp (thay cho gradient) */
function Bands({ colors, top, bottom }: { colors: string[]; top: string; bottom: string }) {
  return (
    <div className="absolute inset-x-0 flex flex-col" style={{ top, bottom }}>
      {colors.map((c, i) => (
        <div key={i} className="relative flex-1" style={{ background: c }}>
          {i > 0 && <div className="absolute inset-x-0 top-0 h-2" style={{ backgroundImage: dither(c, colors[i - 1]), backgroundSize: "8px 8px" }} />}
        </div>
      ))}
    </div>
  );
}

/** Sprite đặt theo đơn vị pixel nghệ thuật (--px = kích thước 1 pixel trên màn hình) */
function Px({ name, k = 1, className = "", style, flip }: { name: SpriteName; k?: number; className?: string; style?: CSSProperties; flip?: boolean }) {
  const { w, h } = spriteSize(name);
  return <Sprite name={name} flip={flip} className={className} style={{ width: `calc(var(--px) * ${w * k})`, height: `calc(var(--px) * ${h * k})`, ...style }} />;
}

/** Sprite 2 khung luân phiên (vỗ cánh, rong lắc, cua giơ càng) */
function Frames({ a, b, k = 1, speed = 0.5 }: { a: SpriteName; b: SpriteName; k?: number; speed?: number }) {
  return (
    <span className="relative inline-block">
      <Px name={a} k={k} className="block" style={{ animation: `frame-a ${speed}s steps(1) infinite` }} />
      <Px name={b} k={k} className="absolute left-0 top-0" style={{ animation: `frame-b ${speed}s steps(1) infinite` }} />
    </span>
  );
}

type Swimmer = { name: SpriteName; top: number; dur: number; delay: number; dir: "l" | "r"; k?: number };
// vị trí top tính theo % chiều cao vùng nước
const SWIMMERS: Swimmer[] = [
  { name: "dolphin", top: 8, dur: 38, delay: -6, dir: "l", k: 1.1 },
  { name: "manta", top: 22, dur: 58, delay: -30, dir: "r" },
  { name: "fishBlue", top: 30, dur: 26, delay: -4, dir: "l" },
  { name: "clownfish", top: 44, dur: 30, delay: -18, dir: "r" },
  { name: "tang", top: 36, dur: 34, delay: -11, dir: "l" },
  { name: "fishYellow", top: 52, dur: 24, delay: -20, dir: "r" },
  { name: "turtle", top: 58, dur: 70, delay: -45, dir: "l" },
  { name: "fishPink", top: 18, dur: 28, delay: -9, dir: "r" },
  { name: "fishGreen", top: 64, dur: 32, delay: -2, dir: "l" },
  { name: "clownfish", top: 70, dur: 27, delay: -14, dir: "l" },
];
// đàn cá nhỏ (cá vàng) bơi theo nhóm
const SCHOOL = [
  [0, 0], [3, -2], [6, 1], [2, 3], [8, -1], [5, 4], [10, 2],
];

export default function OceanBackground() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<SkyPhase>("day");
  useEffect(() => {
    const upd = () => setPhase(skyPhase());
    upd();
    const id = setInterval(upd, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
  // Trang chủ: mặt biển ở 62% màn hình (thuyền ngư dân nổi trên đó). Trang khác: phần lớn là cảnh dưới biển.
  const home = pathname === "/";
  const seaTop = home ? 62 : 14;
  const night = phase === "night";
  const water = `${seaTop}%`;
  const inWater = (p: number) => `calc(${water} + (100% - ${water}) * ${p / 100})`;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [--px:3px] sm:[--px:4px]">
      {/* ---------- TRỜI ---------- */}
      <Bands colors={SKY_BANDS[phase]} top="0" bottom={`calc(100% - ${water})`} />
      {night &&
        Array.from({ length: 40 }, (_, i) => (
          <span
            key={i}
            className="absolute bg-white"
            style={{ left: `${(i * 37) % 100}%`, top: `${((i * 53) % 90) * (seaTop / 100)}%`, width: 3 + (i % 2) * 3, height: 3 + (i % 2) * 3, animation: `twinkle ${1.4 + (i % 4) * 0.5}s steps(2) ${(i % 5) * 0.3}s infinite` }}
          />
        ))}
      {/* mặt trời / mặt trăng */}
      <div className="absolute" style={{ right: "8%", top: home ? "9%" : "1%" }}>
        {night ? (
          <span className="relative block h-14 w-14 border-3 border-black bg-[#F4F1DE] shadow-[4px_4px_0_#000] sm:h-16 sm:w-16">
            <span className="absolute left-2 top-3 h-3 w-3 bg-[#D8D2B8]" />
            <span className="absolute bottom-3 right-3 h-2 w-2 bg-[#D8D2B8]" />
          </span>
        ) : (
          <span className="animate-sun block">
            <Px name="sun" k={home ? 1.2 : 0.8} />
          </span>
        )}
      </div>
      {/* mây trôi */}
      {[
        { top: home ? 6 : 0.5, left: 6, k: 1.2, d: 46 },
        { top: home ? 16 : 3, left: 42, k: 0.9, d: 60 },
        { top: home ? 28 : 6, left: 70, k: 1, d: 52 },
      ].map((c, i) => (
        <div key={i} className="absolute" style={{ top: `${c.top}%`, left: `${c.left}%`, animation: `cloud-drift ${c.d}s steps(60) ${-i * 9}s infinite alternate`, opacity: night ? 0.35 : 1 }}>
          <Px name="cloud" k={c.k} />
        </div>
      ))}
      {/* hải âu */}
      {!night &&
        [
          { top: home ? 14 : 2, d: 34, delay: -5 },
          { top: home ? 22 : 5, d: 42, delay: -22 },
        ].map((g, i) => (
          <div key={i} className="absolute left-0" style={{ top: `${g.top}%`, animation: `swim-r ${g.d}s linear ${g.delay}s infinite` }}>
            <Frames a="gull" b="gull2" speed={0.6} />
          </div>
        ))}
      {/* đảo hải đăng ở chân trời (chỉ khi phần trời đủ cao) */}
      {home && (
        <div className="absolute left-[2%]" style={{ bottom: `calc(100% - ${water} - 6px)` }}>
          <div className="relative">
            <Px name="lighthouse" k={1.1} />
            <span className="absolute left-[44%] top-[9%] h-3 w-28 origin-left -translate-y-1/2 bg-[#FFF3A0]" style={{ animation: "beam 3s steps(3) infinite", clipPath: "polygon(0 35%, 100% 0, 100% 100%, 0 65%)" }} />
          </div>
        </div>
      )}

      {/* ---------- BIỂN ---------- */}
      <Bands colors={SEA_BANDS[phase]} top={water} bottom="0" />
      {/* tia nắng */}
      {[8, 24, 43, 61, 79].map((l, i) => (
        <span
          key={i}
          className="absolute bg-white"
          style={{
            left: `${l}%`,
            top: water,
            bottom: "10%",
            width: "7%",
            clipPath: "polygon(30% 0, 70% 0, 100% 100%, 0 100%)",
            opacity: 0.12,
            animation: `rays ${3 + i * 0.6}s steps(3) ${-i}s infinite`,
          }}
        />
      ))}
      {/* sinh vật bơi ngang */}
      {SWIMMERS.map((s, i) => (
        <div key={i} className="absolute left-0" style={{ top: inWater(s.top), animation: `${s.dir === "l" ? "swim-l" : "swim-r"} ${s.dur}s linear ${s.delay}s infinite` }}>
          <div className="animate-bob" style={{ animationDelay: `${-i * 0.4}s` }}>
            <Px name={s.name} k={s.k ?? 1} />
          </div>
        </div>
      ))}
      {/* đàn cá nhỏ */}
      <div className="absolute left-0" style={{ top: inWater(40), animation: "swim-r 36s linear -12s infinite" }}>
        <div className="relative h-24 w-40">
          {SCHOOL.map(([x, y], i) => (
            <span key={i} className="animate-bob absolute" style={{ left: `calc(var(--px) * ${x * 3})`, top: `calc(var(--px) * ${y * 3 + 12})`, animationDelay: `${-i * 0.3}s` }}>
              <Px name="fishYellow" k={0.55} />
            </span>
          ))}
        </div>
      </div>
      {/* sứa nhấp nhô */}
      {[
        { r: 6, t: 12, k: 1 },
        { r: 13, t: 24, k: 0.7 },
        { r: 3, t: 34, k: 0.8 },
      ].map((j, i) => (
        <div key={i} className="absolute" style={{ right: `${j.r}%`, top: inWater(j.t), animation: `float-soft ${2.4 + i * 0.5}s steps(4) ${-i}s infinite` }}>
          <Px name="jelly" k={j.k} />
        </div>
      ))}
      {/* cá ngựa + cá nóc */}
      <div className="absolute left-[4%]" style={{ top: inWater(34), animation: "float-soft 2.6s steps(4) infinite" }}>
        <Px name="seahorse" />
      </div>
      <div className="absolute left-[10%]" style={{ top: inWater(48), animation: "float-soft 3s steps(4) -1s infinite" }}>
        <Px name="seahorse" k={0.8} flip />
      </div>
      <div className="absolute left-[18%]" style={{ top: inWater(18), animation: "float-soft 3.4s steps(4) -2s infinite" }}>
        <Px name="puffer" />
      </div>
      {/* bong bóng */}
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          className="animate-bubble absolute bottom-0"
          style={{ left: `${(i * 61 + 7) % 100}%`, animationDuration: `${8 + ((i * 7) % 8)}s`, animationDelay: `${-((i * 13) % 12)}s` }}
        >
          <Px name="bubble" k={0.6 + (i % 3) * 0.3} />
        </span>
      ))}

      {/* ---------- ĐÁY BIỂN ---------- */}
      <div className="absolute inset-x-0 bottom-0" style={{ height: "calc(var(--px) * 12)" }}>
        <div className="absolute inset-x-0 top-0 h-2" style={{ backgroundImage: dither("#E8C98F", SEA_BANDS[phase][6]), backgroundSize: "8px 8px" }} />
        <div className="absolute inset-x-0 bottom-0 top-2 border-t-0 bg-[#E8C98F]" />
        <div className="absolute inset-x-0 bottom-0 h-1/2" style={{ backgroundImage: dither("#D9B678", "#E8C98F"), backgroundSize: "8px 8px" }} />
      </div>
      <div className="absolute inset-x-0 bottom-[calc(var(--px)*8)] flex items-end justify-between px-[2%]">
        <span className="flex items-end gap-1">
          <span className="animate-sway"><Frames a="weed" b="weed2" speed={1.2} /></span>
          <Px name="coralPink" />
          <span className="relative">
            <Px name="chest" />
            <span className="absolute -top-2 left-1/2 h-2 w-2 bg-white" style={{ animation: "twinkle 1.2s steps(2) infinite" }} />
          </span>
          <Px name="coralPurple" k={0.8} />
        </span>
        <span className="hidden items-end gap-1 sm:flex">
          <Px name="rock" />
          <span className="animate-sway"><Frames a="weed2" b="weed" speed={1.4} /></span>
          <Px name="starfish" k={0.8} />
          <Px name="coralOrange" />
        </span>
        <span className="flex items-end gap-1">
          <Px name="coralOrange" k={0.8} />
          <span className="animate-sway"><Frames a="weed" b="weed2" speed={1.1} /></span>
          <Px name="coralPink" k={1.1} />
          <Px name="rock" k={0.8} />
          <span className="animate-sway"><Frames a="weed2" b="weed" speed={1.3} /></span>
        </span>
      </div>
      {/* cua bò ngang */}
      <div className="absolute bottom-[calc(var(--px)*5)] right-[22%]" style={{ ["--walk" as string]: "-140px", animation: "walk-x 7s steps(14) infinite" }}>
        <Frames a="crab" b="crab2" speed={0.4} />
      </div>
      <div className="absolute bottom-[calc(var(--px)*4)] left-[32%]">
        <Px name="starfish" k={0.7} />
      </div>

      {/* ---------- MẶT NƯỚC: viền sóng pixel chạy ---------- */}
      <div className="sea-surface absolute inset-x-0" style={{ top: `calc(${water} - 10px)` }} />
    </div>
  );
}
