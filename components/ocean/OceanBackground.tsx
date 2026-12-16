"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { SKY, skyPhase, type SkyPhase } from "@/lib/sky";
import { FISH_PALETTES, RealFish } from "./SeaLife";

const WAVE = (amp: number) => `M0 40 Q 90 ${40 - amp} 180 40 T 360 40 T 540 40 T 720 40 T 900 40 T 1080 40 T 1260 40 T 1440 40 V 120 H 0 Z`;

/** Nền đại dương động phủ toàn web: trời theo giờ, mây, mặt trời/trăng, sóng nhiều lớp, cá bơi, bong bóng */
export default function OceanBackground({ seaTop = 62 }: { seaTop?: number }) {
  const [phase, setPhase] = useState<SkyPhase>("day");
  const reduce = useReducedMotion();
  useEffect(() => {
    const upd = () => setPhase(skyPhase());
    upd();
    const id = setInterval(upd, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
  const sky = SKY[phase];
  const night = phase === "night";

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Trời */}
      <div className="absolute inset-0 transition-[background] duration-[3000ms]" style={{ background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.bottom} ${seaTop}%)` }} />
      {night &&
        Array.from({ length: 50 }, (_, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % (seaTop - 8)}%`, width: 1 + (i % 3), height: 1 + (i % 3), opacity: 0.3 + ((i * 7) % 6) / 10, animation: `twinkle ${2 + (i % 4)}s ease-in-out ${i % 3}s infinite` }}
          />
        ))}
      {/* Mặt trời / mặt trăng */}
      <div className="absolute" style={{ right: "10%", top: night ? "10%" : phase === "day" ? "9%" : `${seaTop - 22}%` }}>
        <div className="absolute -inset-16 rounded-full blur-3xl" style={{ background: sky.glow }} />
        {night ? (
          <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-slate-100 to-slate-300 shadow-[0_0_40px_8px_rgba(226,232,240,.35)]">
            <span className="absolute left-3 top-4 h-3 w-3 rounded-full bg-slate-300/70" />
            <span className="absolute left-8 top-8 h-2 w-2 rounded-full bg-slate-300/70" />
          </div>
        ) : (
          <div className={`relative h-20 w-20 rounded-full ${phase === "day" ? "bg-gradient-to-br from-yellow-100 to-amber-300" : "bg-gradient-to-br from-amber-200 to-orange-500"}`} />
        )}
      </div>
      {/* Mây */}
      {[0, 1, 2, 3].map((i) => (
        <motion.div
          key={i}
          className="absolute left-0"
          style={{ top: `${6 + i * 9}%`, opacity: night ? 0.18 : 0.85 - i * 0.12 }}
          initial={{ x: `${-30 + i * 35}vw` }}
          animate={reduce ? undefined : { x: ["-30vw", "110vw"] }}
          transition={{ duration: 120 + i * 40, repeat: Infinity, ease: "linear", delay: -i * 30 }}
        >
          <svg viewBox="0 0 240 90" className="h-20 w-56 sm:h-24 sm:w-72">
            <defs>
              <linearGradient id={`cl${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" />
                <stop offset="1" stopColor={phase === "dusk" ? "#FED7AA" : "#E0F2FE"} />
              </linearGradient>
            </defs>
            <path d="M20 70 C0 70 0 44 22 42 C24 20 52 12 66 28 C76 6 116 4 126 30 C140 14 176 18 178 42 C204 36 224 52 214 70 Z" fill={`url(#cl${i})`} />
          </svg>
        </motion.div>
      ))}

      {/* Biển */}
      <div className="absolute inset-x-0 bottom-0" style={{ top: `${seaTop}%`, background: `linear-gradient(180deg, ${sky.sea[0]} 0%, ${sky.sea[1]} 100%)` }}>
        {[12, 30, 52, 74, 88].map((l, i) => (
          <motion.div
            key={i}
            className="absolute top-0 h-full w-24 origin-top bg-gradient-to-b from-white/20 to-transparent blur-sm"
            style={{ left: `${l}%`, skewX: -14 }}
            animate={reduce ? undefined : { opacity: [0.2, 0.55, 0.2] }}
            transition={{ duration: 6 + i, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
        {FISH_PALETTES.map((p, i) => {
          const right = i % 2 === 0;
          const size = 46 + ((i * 17) % 40);
          return (
            <motion.div
              key={i}
              className="absolute left-0"
              style={{ top: `${14 + ((i * 13) % 70)}%`, width: size, height: size / 2 }}
              initial={{ x: right ? "-15vw" : "110vw" }}
              animate={reduce ? undefined : { x: right ? ["-15vw", "110vw"] : ["110vw", "-15vw"], y: [0, -10, 0, 8, 0] }}
              transition={{ x: { duration: 26 + i * 6, repeat: Infinity, ease: "linear", delay: -i * 5 }, y: { duration: 4 + i, repeat: Infinity, ease: "easeInOut" } }}
            >
              <div style={{ transform: right ? "scaleX(-1)" : undefined }} className="h-full w-full">
                <RealFish body={p} stripes={i === 1} className="h-full w-full opacity-90 drop-shadow-[0_6px_10px_rgba(0,0,0,.25)]" />
              </div>
            </motion.div>
          );
        })}
        {Array.from({ length: 16 }, (_, i) => (
          <span
            key={i}
            className="animate-bubble absolute bottom-0 rounded-full border border-white/50 bg-white/15"
            style={{ left: `${(i * 61) % 100}%`, width: 5 + (i % 5) * 3, height: 5 + (i % 5) * 3, animationDuration: `${9 + (i % 6)}s`, animationDelay: `${i * 0.8}s` }}
          />
        ))}
        <svg className="absolute bottom-0 h-28 w-full" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path d="M0 80 C240 60 420 96 720 82 C1000 68 1200 98 1440 76 V120 H0 Z" fill="#D6B98C" opacity=".55" />
          {[90, 300, 640, 980, 1300].map((x, i) => (
            <path key={i} d={`M${x} 90 C${x - 18} 60 ${x + 16} 40 ${x} 6`} stroke="#15803D" strokeOpacity=".7" strokeWidth="10" fill="none" strokeLinecap="round" className="animate-bob" style={{ transformOrigin: `${x}px 90px`, animationDelay: `${i * 0.5}s` }} />
          ))}
        </svg>
      </div>
      {/* Các lớp sóng mặt nước */}
      {[
        { amp: 16, dur: 18, op: 0.35, off: -1.6 },
        { amp: 12, dur: 12, op: 0.5, off: -0.6 },
        { amp: 9, dur: 8, op: 0.85, off: 0.4 },
      ].map((w, i) => (
        <div key={i} className="absolute inset-x-0 h-24 overflow-hidden" style={{ top: `calc(${seaTop}% + ${w.off}rem - 2.5rem)` }}>
          <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="animate-wave absolute left-0 top-0 h-full w-[200%]" style={{ animationDuration: `${w.dur}s`, animationDirection: i % 2 ? "reverse" : "normal" }}>
            <path d={WAVE(w.amp)} fill={sky.sea[0]} opacity={w.op} />
            <path d={WAVE(w.amp)} fill={sky.sea[0]} opacity={w.op} transform="translate(1440 0)" />
          </svg>
        </div>
      ))}
    </div>
  );
}
