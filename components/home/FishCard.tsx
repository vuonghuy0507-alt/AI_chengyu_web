"use client";

import { motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import { hskLabel } from "@/lib/types";

import { Icon, SpriteG } from "@/components/pixel/Pixel";
import { SPRITES, type SpriteName } from "@/components/pixel/sprites";
import SpeakButton from "@/components/SpeakButton";

export interface DailyIdiom {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
  meaning_cn?: string;
  hsk_level: string | number | null;
}
export interface DailyData {
  idiom: DailyIdiom;
  hanviet: string;
  /** cá quý (>= 40 điểm): thêm 1 thành ngữ liên quan */
  second?: { idiom: DailyIdiom; hanviet: string } | null;
  wish: string;
  lang?: "vi" | "zh";
  /** con cá đã cắn câu trong game */
  fish?: { id: string; vi: string; zh: string; rarity: string; pts?: number };
}

const RARITY_BG: Record<string, string> = { common: "#DCE3EA", uncommon: "#2ED573", rare: "#1E90FF", legendary: "#FFD23F" };

function IdiomBlock({ idiom, hanviet, big, onOpen }: { idiom: DailyIdiom; hanviet: string; big: boolean; onOpen?: () => void }) {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const meaning = zh ? idiom.meaning_cn || idiom.meaning_vn : idiom.meaning_vn || idiom.meaning_cn;
  const hsk = hskLabel(idiom.hsk_level);
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center text-center">
      <div className="flex items-center gap-2">
        <p className={`font-han font-black tracking-[0.14em] text-ink ${big ? "text-4xl sm:text-6xl" : "text-3xl sm:text-4xl"}`}>{idiom.hanzi}</p>
        <SpeakButton text={idiom.hanzi} className="nb-press grid h-10 w-10 shrink-0 place-items-center rounded-sm border-2 border-black bg-coral text-lg text-ink shadow-[3px_3px_0_#000]" />
      </div>
      <p className="mt-1 text-base font-bold text-deep sm:text-lg">{idiom.pinyin}</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2 text-xs">
        {!zh && hanviet && <span className="rounded-sm border-2 border-black bg-buoy px-2.5 py-0.5 font-bold capitalize text-ink">{t("c.hanviet")}: {hanviet}</span>}
        {hsk && <span className="rounded-sm border-2 border-black bg-deep px-2.5 py-0.5 font-bold text-white">{hsk}</span>}
      </div>
      <p className={`mt-2 max-w-md text-sm font-semibold text-ink sm:text-base ${zh ? "font-han" : ""}`}>{meaning}</p>
      {onOpen && (
        <button onClick={onOpen} className="nb-press mt-2 rounded-sm border-2 border-black bg-white px-3 py-1 text-xs font-black text-ink shadow-[2px_2px_0_#000]">
          <Icon n="search" /> {t("fish.detail")}
        </button>
      )}
    </div>
  );
}

/** Cá được kéo lên rồi xoay ngang: thông điệp + thành ngữ in trên bảng gỗ (chữ nổi bật hơn hình) */
export default function FishCard({ data, compact = false, onOpen }: { data: DailyData; compact?: boolean; onOpen?: (id: string) => void }) {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const two = !!data.second;
  const fishRows = data.fish && data.fish.id in SPRITES ? (SPRITES[data.fish.id as SpriteName] as readonly string[]) : null;
  return (
    <motion.div
      initial={compact ? false : { y: 220, rotate: -90, scale: 0.4, opacity: 0 }}
      animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
      transition={{ duration: 0.7, ease: (p: number) => Math.floor(p * 7) / 7 }}
      className={`relative mx-auto w-full ${two ? "max-w-4xl" : "max-w-2xl"}`}
    >
      <div className={`relative mx-auto ${compact || two ? "w-full" : "w-full sm:w-[86%]"}`}>
        {/* bảng gỗ: khung nâu, đinh góc, mặt giấy kem */}
        <div className="relative rounded-sm border-3 border-black bg-[#A86B35] p-2 shadow-[6px_6px_0_#000] sm:p-3">
          {["left-1 top-1", "right-1 top-1", "left-1 bottom-1", "right-1 bottom-1"].map((pos) => (
            <span key={pos} aria-hidden className={`absolute h-2 w-2 bg-[#5C3A1A] ${pos}`} />
          ))}
          <div className={`flex flex-col items-center rounded-sm border-2 border-black bg-sand text-center ${compact ? "px-3 py-4" : "px-4 py-5 sm:px-8 sm:py-6"}`}>
            {data.fish && fishRows && (
              <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
                <p className="flex items-center gap-2 rounded-sm border-2 border-black bg-white px-3 py-1 text-xs font-black text-ink">
                  <svg viewBox={`0 0 ${Math.max(...fishRows.map((r) => r.length))} ${fishRows.length}`} width="40" height="26" aria-hidden shapeRendering="crispEdges"><SpriteG name={data.fish.id as SpriteName} /></svg>
                  {t("fg.gotFish")}: <span className={zh ? "font-han" : ""}>{zh ? data.fish.zh : data.fish.vi}</span>
                </p>
                <span className="rounded-sm border-2 border-black px-2 py-0.5 text-[11px] font-black text-ink" style={{ background: RARITY_BG[data.fish.rarity] || "#fff" }}>
                  {t(`fg.r.${data.fish.rarity}` as "fg.r.common")}
                  {data.fish.pts ? ` · ${data.fish.pts} ${t("fg.pts")}` : ""}
                </span>
                {two && <span className="animate-pulse rounded-sm border-2 border-black bg-coral px-2 py-0.5 text-[11px] font-black text-ink shadow-[2px_2px_0_#000]">×2 · {t("fg.double")}</span>}
              </div>
            )}
            <p className="text-[11px] font-black uppercase tracking-[0.3em] text-amber-700">{t("home.today")}</p>
            <div className={`mt-2 flex w-full flex-col items-stretch gap-4 ${two ? "sm:flex-row sm:items-start sm:gap-3" : ""}`}>
              <IdiomBlock idiom={data.idiom} hanviet={data.hanviet} big={!two && !compact} onOpen={onOpen ? () => onOpen(data.idiom.id) : undefined} />
              {two && data.second && (
                <>
                  <span aria-hidden className="mx-auto grid h-9 w-9 shrink-0 place-items-center self-center rounded-sm border-2 border-black bg-buoy text-lg font-black text-ink">+</span>
                  <IdiomBlock idiom={data.second.idiom} hanviet={data.second.hanviet} big={false} onOpen={onOpen ? () => onOpen(data.second!.idiom.id) : undefined} />
                </>
              )}
            </div>
            {/* câu chúc được viết theo ngôn ngữ lúc câu; đổi ngôn ngữ giao diện thì ẩn để không trộn ngôn ngữ */}
            {(data.lang ?? "vi") === lang && (
              <p className={`mt-4 max-w-2xl rounded-sm border-2 border-black bg-white px-4 py-3 text-left text-sm font-medium leading-relaxed text-amber-900 sm:text-[15px] ${zh ? "font-han" : ""}`}>
                <Icon n="sparkles" /> {data.wish}
              </p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
