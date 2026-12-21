"use client";

import { motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import { hskLabel } from "@/lib/types";

import { Icon, SpriteG } from "@/components/pixel/Pixel";
import { SPRITES, type SpriteName } from "@/components/pixel/sprites";
import SpeakButton from "@/components/SpeakButton";
export interface DailyData {
  idiom: { id: string; hanzi: string; pinyin: string; meaning_vn: string; meaning_cn?: string; hsk_level: string | number | null };
  hanviet: string;
  wish: string;
  lang?: "vi" | "zh";
  /** con cá đã cắn câu trong game */
  fish?: { id: string; vi: string; zh: string; rarity: string };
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
      <div className={`relative mx-auto ${compact ? "w-full" : "w-full sm:w-[86%]"}`}>
        {/* bảng gỗ: khung nâu, đinh góc, mặt giấy kem */}
        <div className="relative rounded-sm border-3 border-black bg-[#A86B35] p-2 shadow-[6px_6px_0_#000] sm:p-3">
          {["left-1 top-1", "right-1 top-1", "left-1 bottom-1", "right-1 bottom-1"].map((pos) => (
            <span key={pos} aria-hidden className={`absolute h-2 w-2 bg-[#5C3A1A] ${pos}`} />
          ))}
          <div className={`flex flex-col items-center rounded-sm border-2 border-black bg-sand text-center ${compact ? "px-3 py-4" : "px-4 py-5 sm:px-8 sm:py-6"}`}>
            {data.fish && data.fish.id in SPRITES && (
              <p className="mb-2 flex items-center gap-2 rounded-sm border-2 border-black bg-white px-3 py-1 text-xs font-black text-ink">
                <svg viewBox={`0 0 ${Math.max(...(SPRITES[data.fish.id as SpriteName] as readonly string[]).map((r) => r.length))} ${(SPRITES[data.fish.id as SpriteName] as readonly string[]).length}`} width="34" height="24" aria-hidden shapeRendering="crispEdges"><SpriteG name={data.fish.id as SpriteName} /></svg>
                {t("fg.gotFish")}: <span className={zh ? "font-han" : ""}>{zh ? data.fish.zh : data.fish.vi}</span>
              </p>
            )}
            <p className="text-[11px] font-black uppercase tracking-[0.3em] text-amber-700">{t("home.today")}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className={`font-han font-black tracking-[0.18em] text-ink ${compact ? "text-4xl" : "text-4xl sm:text-6xl"}`}>{data.idiom.hanzi}</p>
              <SpeakButton text={data.idiom.hanzi} className="nb-press grid h-11 w-11 place-items-center rounded-sm border-2 border-black bg-coral text-lg text-ink shadow-[3px_3px_0_#000]" />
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
