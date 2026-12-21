"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang, type DictKey } from "@/lib/i18n";
import { api, lsGet, lsSet, todayKey } from "@/lib/client";
import { playSound } from "@/lib/sound";
import { hskLabel } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import FishingGame from "@/components/fishing/FishingGame";
import type { Species } from "@/components/fishing/engine";
import FishCard, { type DailyData } from "@/components/home/FishCard";
import SearchBox from "@/components/dict/SearchBox";

import { Icon, type IconName } from "@/components/pixel/Pixel";
type Phase = "boot" | "idle" | "caught" | "wave" | "learn";
interface DailyStore {
  date: string;
  data: DailyData | null;
}
interface Card {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning_vn: string | null;
  meaning_cn: string | null;
  hsk_level: string | number | null;
  hanviet: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/* Card luân phiên màu (Neo-Brutalism) */
const CARD_TONES = ["bg-white", "bg-[#FFF0C2]", "bg-[#DCEEFF]", "bg-[#FFD3E2]"];
const ICON_TONES = ["bg-primary", "bg-coral", "bg-kelp", "bg-reef"];

/** Sóng lớn trào qua màn hình — vẽ bằng bậc pixel màu phẳng, mép bọt trắng viền đen */
function BigPixelWave() {
  const top = (x: number, y0: number, amp: number, seed: number) =>
    Math.round((y0 + Math.sin((x + seed) / 260) * amp - (x > 2200 ? (x - 2200) * 0.25 : 0)) / 20) * 20;
  const steps = (y0: number, amp: number, seed: number) => {
    let d = `M0 800 V${top(0, y0, amp, seed)}`;
    for (let x = 0; x <= 2600; x += 40) d += ` H${x} V${top(x, y0, amp, seed)}`;
    return d + " H2600 V800 Z";
  };
  return (
    <svg viewBox="0 0 2600 800" preserveAspectRatio="none" className="h-full w-full" shapeRendering="crispEdges">
      <path d={steps(220, 70, 0)} fill="#00D4FF" stroke="#000" strokeWidth="8" />
      <path d={steps(300, 60, 120)} fill="#1E90FF" />
      <path d={steps(420, 50, 260)} fill="#0B3D91" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={i * 100 + 20} y={top(i * 100 + 20, 220, 70, 0) - 20} width="40" height="20" fill="#FFFFFF" stroke="#000" strokeWidth="6" />
      ))}
    </svg>
  );
}

const FEATURES: { href: string; icon: IconName; title: DictKey; desc: DictKey }[] = [
  { href: "/dictionary", icon: "search" as IconName, title: "nav.dict", desc: "home.f.dict" },
  { href: "/flashcards", icon: "cards" as IconName, title: "nav.flash", desc: "home.f.flash" },
  { href: "/exercises", icon: "notes" as IconName, title: "nav.exercise", desc: "home.f.ex" },
  { href: "/polish", icon: "pen" as IconName, title: "nav.polish", desc: "home.f.polish" },
];

export default function Home() {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const { user, userLoaded, navigate, streak, toast } = useApp();
  const [phase, setPhase] = useState<Phase>("boot");
  // chơi tự do (đã nhận thông điệp hôm nay, chỉ câu cho vui / phá kỷ lục)
  const [freePlay, setFreePlay] = useState(false);
  const [daily, setDaily] = useState<DailyData | null>(null);
  const [cards, setCards] = useState<Card[] | null>(null);
  const running = useRef(false);
  const storeKey = user ? `chengyu:daily:${user.id}` : null;

  // Đã câu hôm nay -> vào thẳng khu học; chưa -> cảnh ra khơi
  useEffect(() => {
    if (!userLoaded) return;
    if (!storeKey) return setPhase("idle");
    const s = lsGet<DailyStore | null>(storeKey, null);
    if (s?.date === todayKey()) {
      setDaily(s.data);
      setPhase("learn");
    } else setPhase("idle");
  }, [userLoaded, storeKey]);

  const loadCards = useCallback(() => {
    setCards(null);
    api<{ items: Card[] }>("/api/random?n=6").then((r) => setCards(r.items)).catch(() => setCards([]));
  }, []);
  useEffect(() => {
    if (phase === "learn" && cards === null) loadCards();
  }, [phase, cards, loadCards]);

  /** Con cá đầu tiên trong ngày mang thông điệp may mắn; các con sau chỉ cộng điểm */
  const onCatch = async (sp: Species): Promise<"daily" | "free"> => {
    if (freePlay || running.current) return "free";
    running.current = true;
    try {
      const d = await api<DailyData>("/api/daily", { json: { lang } });
      setDaily({ ...d, fish: { id: sp.id, vi: sp.vi, zh: sp.zh, rarity: sp.rarity } });
      playSound("reveal");
      setPhase("caught");
      return "daily";
    } catch (e) {
      toast((e as Error).message, "error");
      return "free";
    } finally {
      running.current = false;
    }
  };

  /** Nhận thông điệp -> sóng lớn trào qua -> thuyền lướt đi -> khu học */
  const accept = async () => {
    if (storeKey) lsSet(storeKey, { date: todayKey(), data: daily });
    playSound("swim");
    setPhase("wave");
    await sleep(1100);
    setFreePlay(false);
    setPhase("learn");
    window.scrollTo({ top: 0 });
  };

  const skip = () => {
    if (freePlay) {
      setFreePlay(false);
      return setPhase("learn");
    }
    if (storeKey && !lsGet<DailyStore | null>(storeKey, null)) lsSet(storeKey, { date: todayKey(), data: null });
    setPhase("learn");
  };

  const stageVisible = phase !== "learn" && phase !== "boot";

  return (
    <div className="relative min-h-[calc(100vh-var(--nav-h))]">
      {/* ===================== CẢNH RA KHƠI ===================== */}
      {stageVisible && (
        <div className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-30 overflow-hidden">
          {/* GAME: biển rộng, ông ngư dân chèo thuyền, cá bơi thật */}
          <FishingGame
            onCatch={onCatch}
            paused={phase !== "idle"}
            onSkip={skip}
            skipLabel={freePlay ? t("fg.backLearn") : t("fish.skip")}
            streakText={streak ? t("streak.tip").replace("{n}", String(streak.count)) : null}
          />

          {/* cá được kéo lên, xoay ngang, chữ nổi bật */}
          <AnimatePresence>
            {phase === "caught" && daily && (
              <motion.div key="caught" className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-ink/75 p-4" exit={{ opacity: 0 }}>
                <FishCard data={daily} />
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={accept} className="nb-press rounded-sm border-3 border-black bg-coral px-7 py-3 font-black text-ink shadow-[4px_4px_0_#000]"><Icon n="sparkles" /> {t("fish.accept")}</button>
                  <button onClick={() => { lsSet(storeKey || "x", { date: todayKey(), data: daily }); navigate(`/dictionary?id=${encodeURIComponent(daily.idiom.id)}`); }} className="nb-press rounded-sm border-3 border-black bg-white px-6 py-3 font-black text-ink shadow-[4px_4px_0_#000]">
                    <Icon n="search" /> {t("fish.detail")}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* sóng lớn trào qua màn hình */}
          <AnimatePresence>
            {phase === "wave" && (
              <motion.div key="wave" className="absolute inset-y-0 z-40 w-[260vw]" initial={{ x: "-260vw" }} animate={{ x: "100vw" }} transition={{ duration: 1.1, ease: (p: number) => Math.floor(p * 22) / 22 }}>
                <BigPixelWave />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ===================== KHU HỌC ===================== */}
      {phase === "learn" && (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: (p: number) => Math.floor(p * 5) / 5 }} className="mx-auto max-w-6xl space-y-8 px-4 pb-28 pt-10">
          <section className="content-plate !z-30 bg-sand text-center sm:p-7">
            <h1 className="font-display text-3xl font-black leading-tight text-ink sm:text-5xl">{t("home.hero")}</h1>
            <p className="mx-auto mt-2 max-w-xl text-base font-medium leading-relaxed text-ink/85">{t("home.heroSub")}</p>
            {streak && <p className="mx-auto mt-3 w-fit rounded-sm border-2 border-black bg-buoy px-4 py-1.5 text-sm font-black text-ink shadow-[3px_3px_0_#000]"><Icon n="sail" /> {t("streak.tip").replace("{n}", String(streak.count))}</p>}
            <div className="mx-auto mt-6 max-w-2xl text-left">
              <SearchBox
                onSubmit={(q) => navigate(`/dictionary?q=${encodeURIComponent(q)}`)}
                onPick={(item) => ("id" in item ? navigate(`/dictionary?id=${encodeURIComponent(String(item.id))}`) : navigate(`/dictionary?q=${encodeURIComponent(item.hanzi)}`))}
              />
            </div>
          </section>

          <section className="glass rounded-sm p-5 sm:p-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-ink"><Icon n="rod" /> {t("home.today")}</h2>
              <div className="flex flex-wrap gap-2">
                {daily && (
                  <button onClick={() => { setFreePlay(true); setPhase("idle"); window.scrollTo({ top: 0 }); }} className="nb-press min-h-9 rounded-sm border-2 border-black bg-coral px-3 py-1.5 text-xs font-black text-ink shadow-[3px_3px_0_#000]"><Icon n="rod" /> {t("fg.playAgain")}</button>
                )}
                <button onClick={() => { setDaily(null); setFreePlay(false); setPhase("idle"); }} className="nb-press min-h-9 rounded-sm border-2 border-black bg-buoy px-3 py-1.5 text-xs font-black text-ink shadow-[3px_3px_0_#000]">{t("home.replay")}</button>
              </div>
            </div>
            {daily ? (
              <button onClick={() => navigate(`/dictionary?id=${encodeURIComponent(daily.idiom.id)}`)} className="block w-full">
                <FishCard data={daily} compact />
              </button>
            ) : (
              <div className="py-4 text-center">
                <button onClick={() => setPhase("idle")} className="nb-press rounded-sm border-3 border-black bg-coral px-6 py-3 font-black text-ink shadow-[4px_4px_0_#000]"><Icon n="rod" /> {t("fish.cast")}</button>
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="title-plate text-xl font-black"><Icon n="shell" /> {t("home.random")}</h2>
              <span className="rounded-sm border-2 border-black bg-buoy px-3 py-1.5 text-xs font-black text-ink shadow-[3px_3px_0_#000]"><Icon n="sun" /> {t("home.dailyNote")}</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards === null
                ? Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-36 rounded-sm" />)
                : cards.map((c, ci) => (
                    <button key={c.id} onClick={() => navigate(`/dictionary?id=${encodeURIComponent(c.id)}`)} className={`water-card nb-press group rounded-sm p-5 text-left ${CARD_TONES[ci % CARD_TONES.length]}`}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-han text-3xl font-bold tracking-[0.06em] text-ink group-hover:text-deep">{c.hanzi}</p>
                        {hskLabel(c.hsk_level) && <span className="rounded-sm border-2 border-black bg-white px-2 py-0.5 text-[11px] font-bold text-ink">{hskLabel(c.hsk_level)}</span>}
                      </div>
                      <p className="mt-1 font-bold text-deep">{c.pinyin}</p>
                      <p className={`mt-2 line-clamp-2 text-sm text-ink/85 ${zh ? "font-han" : ""}`}>{zh ? c.meaning_cn || c.meaning_vn : c.meaning_vn || c.meaning_cn}</p>
                    </button>
                  ))}
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, fi) => (
              <button key={f.href} onClick={() => navigate(f.href)} className="water-card nb-press flex flex-col items-start gap-2 rounded-sm p-5 text-left">
                <span className={`grid h-12 w-12 place-items-center rounded-sm border-3 border-black text-2xl text-ink shadow-[3px_3px_0_#000] ${ICON_TONES[fi % ICON_TONES.length]}`}><Icon n={f.icon} /></span>
                <p className="text-lg font-black text-ink">{t(f.title)}</p>
                <p className="text-sm text-ink/80">{t(f.desc)}</p>
              </button>
            ))}
          </section>
        </motion.div>
      )}
    </div>
  );
}
