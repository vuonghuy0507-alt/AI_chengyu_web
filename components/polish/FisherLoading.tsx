"use client";

import { useEffect, useRef } from "react";
import FishingScene from "../FishingScene";

/** Màn hình chờ: bác ngư dân câu cá trên biển anime + dòng chữ chạy */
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
      className={`animate-pop relative overflow-hidden rounded-[2rem] shadow-xl ring-4 ring-white ${compact ? "h-64" : "h-[min(460px,62vh)]"}`}
    >
      <FishingScene phase="biting" />
      <div className="absolute inset-x-0 top-5 z-10 overflow-hidden">
        <div className="marquee flex w-max gap-16 whitespace-nowrap text-lg font-black text-white drop-shadow-[0_2px_6px_rgba(1,87,155,.7)] sm:text-2xl">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i}>🎣 {text}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
