"use client";

import { useEffect, useRef } from "react";
import FishingStage from "../ocean/FishingStage";

import { Icon } from "@/components/pixel/Pixel";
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
      className={`animate-pop relative overflow-hidden rounded-sm border-3 border-black bg-[#7EC8FF] shadow-[6px_6px_0_#000] ${compact ? "h-72" : "h-[min(440px,60vh)]"}`}
    >
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-[55%] border-t-3 border-black bg-primary" />
      <div aria-hidden className="sea-surface absolute inset-x-0 top-[calc(55%-10px)]" />
      <div className="absolute left-1/2 top-[55%] w-[min(640px,130%)] -translate-x-1/2 -translate-y-[77%]">
        <FishingStage pose="reel" showHooked />
      </div>
      <div className="absolute inset-x-0 top-5 z-10 overflow-hidden">
        <div className="marquee flex w-max gap-16 whitespace-nowrap text-lg font-black text-white [text-shadow:2px_2px_0_#000,-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000] sm:text-2xl">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i}><Icon n="rod" /> {text}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
