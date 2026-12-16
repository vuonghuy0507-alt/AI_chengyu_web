"use client";

import { motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import { speak } from "@/lib/client";
import { hskLabel } from "@/lib/types";

import { Icon, Sprite } from "@/components/pixel/Pixel";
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
      transition={{ duration: 0.7, ease: (p: number) => Math.floor(p * 7) / 7 }}
      className="relative mx-auto w-full max-w-2xl"
    >
      {/* cá chép pixel ôm bảng gỗ (dựng lại theo ảnh nhóm gửi) */}
      <div aria-hidden className="animate-bob pointer-events-none absolute -inset-x-[6%] -inset-y-6 sm:-inset-x-[9%] sm:-inset-y-10">
        <Sprite name="koi" className="h-full w-full" />
      </div>
      {[
        { l: "4%", t: "8%", s: 14, d: 0 },
        { l: "9%", t: "-2%", s: 10, d: 0.6 },
        { l: "94%", t: "70%", s: 12, d: 1.1 },
      ].map((b, i) => (
        <span key={i} aria-hidden className="absolute animate-float" style={{ left: b.l, top: b.t, width: b.s, height: b.s, animationDelay: `${b.d}s` }}>
          <Sprite name="bubble" className="h-full w-full" />
        </span>
      ))}
      <div className={`relative mx-auto ${compact ? "w-[78%] py-4" : "w-[80%] py-6 sm:w-[70%] sm:py-8"}`}>
        {/* bảng gỗ: khung nâu, đinh góc, mặt giấy kem */}
        <div className="relative rounded-sm border-3 border-black bg-[#A86B35] p-2 shadow-[6px_6px_0_#000] sm:p-3">
          {["left-1 top-1", "right-1 top-1", "left-1 bottom-1", "right-1 bottom-1"].map((pos) => (
            <span key={pos} aria-hidden className={`absolute h-2 w-2 bg-[#5C3A1A] ${pos}`} />
          ))}
          <div className={`flex flex-col items-center rounded-sm border-2 border-black bg-sand text-center ${compact ? "px-3 py-4" : "px-4 py-5 sm:px-8 sm:py-6"}`}>
            <p className="text-[11px] font-black uppercase tracking-[0.3em] text-amber-700">{t("home.today")}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className={`font-han font-black tracking-[0.18em] text-ink ${compact ? "text-4xl" : "text-4xl sm:text-6xl"}`}>{data.idiom.hanzi}</p>
              <button onClick={() => speak(data.idiom.hanzi)} className="nb-press grid h-11 w-11 place-items-center rounded-sm border-2 border-black bg-white text-lg text-ink shadow-[3px_3px_0_#000]" aria-label={t("d.listen")}><Icon n="volume" /></button>
            </div>
            <p className="mt-1 text-lg font-bold text-deep">{data.idiom.pinyin}</p>
            <div className="mt-1 flex flex-wrap justify-center gap-2 text-xs">
              {!zh && data.hanviet && <span className="rounded-sm border-2 border-black bg-buoy px-2.5 py-0.5 font-bold capitalize text-ink">{t("c.hanviet")}: {data.hanviet}</span>}
              {hsk && <span className="rounded-sm border-2 border-black bg-deep px-2.5 py-0.5 font-bold text-white">{hsk}</span>}
            </div>
            <p className={`mt-3 max-w-md font-semibold text-ink ${zh ? "font-han" : ""}`}>{meaning}</p>
            {/* câu chúc được viết theo ngôn ngữ lúc câu; đổi ngôn ngữ giao diện thì ẩn để không trộn ngôn ngữ */}
            {(data.lang ?? "vi") === lang && <p className={`mt-3 max-w-md rounded-sm border-2 border-black bg-white px-4 py-2 text-sm font-medium italic text-amber-800 ${zh ? "font-han" : ""}`}>{data.wish}</p>}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
