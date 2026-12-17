"use client";

import { useEffect, useRef } from "react";
import LoadingScene from "../LoadingScene";

/** Màn chờ của Nâng tầm câu chữ — cùng cảnh với màn chờ chung của web (thuyền 3 bạn trên sóng pixel) */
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
      className={`animate-pop relative overflow-hidden rounded-sm border-3 border-black bg-[#7EC8FF] shadow-[6px_6px_0_#000] ${compact ? "min-h-72" : "min-h-[min(400px,60vh)]"}`}
    >
      <LoadingScene text={text} inline />
    </div>
  );
}
