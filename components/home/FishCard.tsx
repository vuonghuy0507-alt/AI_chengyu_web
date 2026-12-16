"use client";

import { motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import { speak } from "@/lib/client";
import { hskLabel } from "@/lib/types";

export interface DailyData {
  idiom: { id: string; hanzi: string; pinyin: string; meaning_vn: string; meaning_cn?: string; hsk_level: string | number | null };
  hanviet: string;
  wish: string;
  lang?: "vi" | "zh";
}

/** Cá được kéo lên rồi xoay ngang: thông điệp + thành ngữ in trên thân cá (chữ nổi bật hơn hình) */
export default function FishCard({ data, compact = false }: { data: DailyData; compact?: boolean }) {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const meaning = zh ? data.idiom.meaning_cn || data.idiom.meaning_vn : data.idiom.meaning_vn || data.idiom.meaning_cn;
  const hsk = hskLabel(data.idiom.hsk_level);
  return (
    <motion.div
      initial={compact ? false : { y: 220, rotate: -90, scale: 0.4, opacity: 0 }}
      animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 120, damping: 14 }}
      className="relative mx-auto w-full max-w-2xl"
    >
      {/* thân cá nền (mờ để chữ nổi bật) */}
      <svg viewBox="0 0 600 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="fc-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FEF3C7" />
            <stop offset="1" stopColor="#FCD34D" />
          </linearGradient>
        </defs>
        <path d="M500 150 C540 100 570 60 598 40 C584 110 584 190 598 260 C570 240 540 200 500 150 Z" fill="#F59E0B" opacity=".85" />
        <path d="M8 150 C40 40 200 8 330 10 C430 12 500 80 512 150 C500 220 430 288 330 290 C200 292 40 260 8 150 Z" fill="url(#fc-body)" stroke="#F59E0B" strokeWidth="4" />
        <circle cx="70" cy="122" r="16" fill="#fff" stroke="#B45309" strokeWidth="3" />
        <circle cx="66" cy="122" r="8" fill="#1F2937" />
      </svg>
      <div className={`relative flex flex-col items-center text-center ${compact ? "px-14 py-7 sm:px-24" : "px-16 py-10 sm:px-28 sm:py-12"}`}>
        <p className="text-[11px] font-black uppercase tracking-[0.3em] text-amber-700">{t("home.today")}</p>
        <div className="mt-1 flex items-center gap-2">
          <p className={`font-han font-black tracking-[0.18em] text-sea-900 ${compact ? "text-4xl" : "text-5xl sm:text-6xl"}`}>{data.idiom.hanzi}</p>
          <button onClick={() => speak(data.idiom.hanzi)} className="rounded-full bg-white/80 p-2 text-lg shadow" aria-label={t("d.listen")}>🔊</button>
        </div>
        <p className="mt-1 text-lg font-bold text-sea-700">{data.idiom.pinyin}</p>
        <div className="mt-1 flex flex-wrap justify-center gap-2 text-xs">
          {!zh && data.hanviet && <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-semibold capitalize text-amber-800">{t("c.hanviet")}: {data.hanviet}</span>}
          {hsk && <span className="rounded-full bg-sea-700 px-2.5 py-0.5 font-bold text-white">{hsk}</span>}
        </div>
        <p className={`mt-3 max-w-md font-semibold text-sea-900 ${zh ? "font-han" : ""}`}>{meaning}</p>
        {/* câu chúc được viết theo ngôn ngữ lúc câu; đổi ngôn ngữ giao diện thì ẩn để không trộn ngôn ngữ */}
        {(data.lang ?? "vi") === lang && <p className={`mt-3 max-w-md rounded-2xl bg-white/80 px-4 py-2 text-sm font-medium italic text-amber-800 ${zh ? "font-han" : ""}`}>{data.wish}</p>}
      </div>
    </motion.div>
  );
}
