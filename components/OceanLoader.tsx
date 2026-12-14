"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { Bubbles, Dolphin, WaveStrip } from "./Decor";

/** Màn hình chờ chuyển trang với câu khẩu hiệu “成”风破浪，“语”你前行 */
export default function OceanLoader({ overlay = false }: { overlay?: boolean }) {
  const { t } = useLang();
  const jokes = t("loader.jokes").split("|");
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(Math.floor(Math.random() * jokes.length));
    const id = setInterval(() => setI((x) => (x + 1) % jokes.length), 1600);
    return () => clearInterval(id);
  }, [jokes.length]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${overlay ? "fixed inset-0 z-[150]" : "relative min-h-[70vh]"} flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-sea-400 via-sea-600 to-sea-900 text-white`}
    >
      <Bubbles count={18} />
      <div className="relative mb-6 h-24 w-40">
        <Dolphin className="absolute left-6 top-0 h-20 w-28 animate-bob" color="#e1f5fe" />
      </div>
      <p className="font-han text-center text-3xl font-black tracking-wider drop-shadow-lg sm:text-5xl">
        <span className="text-coral">“成”</span>风破浪，<span className="text-amber-300">“语”</span>你前行
      </p>
      <p className="mt-3 text-sm font-medium text-white/85 sm:text-base">{t("quote.sub")}</p>
      <div className="mt-8 h-2 w-56 overflow-hidden rounded-full bg-white/25">
        <div className="skeleton h-full w-full opacity-80" />
      </div>
      <p key={i} className="animate-pop mt-4 text-sm text-sea-100">{jokes[i]}</p>
      <WaveStrip className="bottom-0" fill="rgba(255,255,255,.25)" height={40} duration={10} />
      <WaveStrip className="bottom-0" fill="rgba(224,247,250,.35)" height={28} duration={7} />
    </div>
  );
}
