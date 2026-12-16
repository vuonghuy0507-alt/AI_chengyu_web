"use client";

import { useEffect, useRef } from "react";
import FishingStage from "../ocean/FishingStage";

/** Màn hình chờ: bác ngư dân câu cá trên biển + dòng chữ chạy */
export default function FisherLoading({ text, compact = false }: { text: string; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      className={`animate-pop relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-sky-400 from-55% to-[#0C4A6E] to-55% shadow-xl ring-4 ring-white ${compact ? "h-72" : "h-[min(440px,60vh)]"}`}
    >
      <div className="absolute left-1/2 top-[55%] w-[min(640px,130%)] -translate-x-1/2 -translate-y-[77%]">
        <FishingStage pose="reel" showHooked />
      </div>
      <div className="absolute inset-x-0 top-5 z-10 overflow-hidden">
        <div className="marquee flex w-max gap-16 whitespace-nowrap text-lg font-black text-white drop-shadow-[0_2px_6px_rgba(12,74,110,.8)] sm:text-2xl">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i}>🎣 {text}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
