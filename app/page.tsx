"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang, type DictKey } from "@/lib/i18n";
import { api, lsGet, lsSet, todayKey } from "@/lib/client";
import { playSound } from "@/lib/sound";
import { hskLabel } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import FishingStage, { type Pose } from "@/components/ocean/FishingStage";
import FishCard, { type DailyData } from "@/components/home/FishCard";
import SearchBox from "@/components/dict/SearchBox";

type Phase = "boot" | "idle" | "fishing" | "caught" | "wave" | "sailing" | "learn";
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
const FEATURES: { href: string; icon: string; title: DictKey; desc: DictKey }[] = [
  { href: "/dictionary", icon: "🔎", title: "nav.dict", desc: "home.f.dict" },
  { href: "/polish", icon: "✒️", title: "nav.polish", desc: "home.f.polish" },
  { href: "/exercises", icon: "📝", title: "nav.exercise", desc: "home.f.ex" },
  { href: "/flashcards", icon: "🗂️", title: "nav.flash", desc: "home.f.flash" },
];

export default function Home() {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const { user, userLoaded, navigate, streak, toast } = useApp();
  const [phase, setPhase] = useState<Phase>("boot");
  const [pose, setPose] = useState<Pose>("idle");
  const [bite, setBite] = useState(false);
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

  /** Thả câu -> chờ -> cá cắn câu -> kéo cá (trong lúc lấy thông điệp) -> cá lên mặt nước */
  const startFishing = async () => {
    if (running.current) return;
    running.current = true;
    setPhase("fishing");
    const req = api<DailyData>("/api/daily", { json: { lang } });
    try {
      setPose("cast");
      playSound("cast");
      await sleep(900);
      setPose("wait");
      await sleep(550);
      setPose("bite");
      setBite(true);
      playSound("bite");
      await sleep(600);
      setPose("reel");
      playSound("reel");
      const [d] = await Promise.all([req, sleep(900)]);
      setDaily(d);
      setPose("hold");
      playSound("reveal");
      setPhase("caught");
    } catch (e) {
      toast((e as Error).message, "error");
      setPose("idle");
      setPhase("idle");
    } finally {
      setBite(false);
      running.current = false;
    }
  };

  /** Nhận thông điệp -> sóng lớn trào qua -> thuyền lướt đi -> khu học */
  const accept = async () => {
    if (storeKey) lsSet(storeKey, { date: todayKey(), data: daily });
    playSound("swim");
    setPhase("wave");
    await sleep(1100);
    setPhase("sailing");
    await sleep(900);
    setPhase("learn");
    setPose("idle");
    window.scrollTo({ top: 0 });
  };

  const skip = () => {
    if (storeKey && !lsGet<DailyStore | null>(storeKey, null)) lsSet(storeKey, { date: todayKey(), data: null });
    setPhase("learn");
  };

  const stageVisible = phase !== "learn" && phase !== "boot";

  return (
    <div className="relative min-h-[calc(100vh-64px)]">
      {/* ===================== CẢNH RA KHƠI ===================== */}
      {stageVisible && (
        <div className="fixed inset-x-0 bottom-0 top-[64px] z-30 overflow-hidden">
          <AnimatePresence>
            {(phase === "idle" || phase === "fishing") && (
              <motion.header key="title" className="absolute inset-x-0 top-[5vh] z-10 px-4 text-center" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}>
                <h1 className="font-display text-4xl font-black text-[#F8FAFC] drop-shadow-[0_4px_12px_rgba(12,74,110,.6)] sm:text-6xl">{t("fish.title")}</h1>
                <p className="mt-2 font-semibold text-[#F8FAFC]/90 drop-shadow sm:text-lg">{t("fish.sub")}</p>
                {streak && <p className="mx-auto mt-3 w-fit rounded-full bg-slate-900/35 px-4 py-1.5 text-sm font-bold text-amber-200 backdrop-blur">⛵ {t("streak.tip").replace("{n}", String(streak.count))}</p>}
              </motion.header>
            )}
          </AnimatePresence>

          {/* thuyền + ngư dân đặt đúng mép nước của nền biển (62% chiều cao màn hình) */}
          <motion.div
            className="absolute left-1/2 w-[min(860px,118vw)]"
            style={{ top: "calc(62vh - 64px)", x: "-50%", y: "-77%" }}
            animate={phase === "sailing" ? { x: "70%", opacity: 0 } : { x: "-50%", opacity: 1 }}
            transition={{ duration: phase === "sailing" ? 0.9 : 0.4, ease: "easeIn" }}
          >
            <FishingStage pose={pose} showHooked={pose === "reel"} />
          </motion.div>

          <AnimatePresence>
            {bite && (
              <motion.p key="bite" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-[30vh] z-20 -translate-x-1/2 rounded-full bg-amber-500 px-6 py-2 text-xl font-black text-white shadow-xl">
                🎣 {t("fish.biting")}
              </motion.p>
            )}
          </AnimatePresence>
          {phase === "fishing" && pose === "reel" && (
            <p className="absolute left-1/2 top-[38vh] z-20 -translate-x-1/2 rounded-full bg-slate-900/40 px-4 py-1 text-sm font-bold text-white backdrop-blur">{t("fish.reeling")}</p>
          )}

          {phase === "idle" && (
            <div className="absolute inset-x-0 bottom-[8vh] z-20 flex flex-col items-center gap-3">
              <button onClick={startFishing} className="animate-glow rounded-full border-4 border-white/80 bg-gradient-to-b from-amber-400 to-amber-600 px-10 py-4 text-xl font-black text-white shadow-[0_8px_0_#92400E] transition hover:scale-105 active:translate-y-1 sm:text-2xl">
                🎣 {t("fish.cast")}
              </button>
              <button onClick={skip} className="text-sm font-semibold text-white/90 underline underline-offset-4">{t("fish.skip")}</button>
            </div>
          )}

          {/* cá được kéo lên, xoay ngang, chữ nổi bật */}
          <AnimatePresence>
            {phase === "caught" && daily && (
              <motion.div key="caught" className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[2px]" exit={{ opacity: 0 }}>
                <FishCard data={daily} />
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={accept} className="rounded-full bg-amber-500 px-7 py-3 font-black text-white shadow-lg hover:bg-amber-600">✨ {t("fish.accept")}</button>
                  <button onClick={() => { lsSet(storeKey || "x", { date: todayKey(), data: daily }); navigate(`/dictionary?id=${encodeURIComponent(daily.idiom.id)}`); }} className="rounded-full bg-white px-6 py-3 font-bold text-sea-800 shadow">
                    🔎 {t("fish.detail")}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* sóng lớn trào qua màn hình */}
          <AnimatePresence>
            {phase === "wave" && (
              <motion.div key="wave" className="absolute inset-y-0 z-40 w-[260vw]" initial={{ x: "-260vw" }} animate={{ x: "100vw" }} transition={{ duration: 1.1, ease: [0.45, 0.05, 0.55, 0.95] }}>
                <svg viewBox="0 0 2600 800" preserveAspectRatio="none" className="h-full w-full">
                  <defs>
                    <linearGradient id="bigwave" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" stopColor="#0C4A6E" />
                      <stop offset=".7" stopColor="#0369A1" />
                      <stop offset="1" stopColor="#38BDF8" />
                    </linearGradient>
                  </defs>
                  <path d="M0 800 V200 C500 120 900 260 1400 160 C1800 80 2100 40 2400 120 C2520 160 2560 260 2480 340 C2440 380 2560 420 2600 400 V800 Z" fill="url(#bigwave)" />
                  <path d="M2380 130 C2500 170 2540 260 2470 330" stroke="#fff" strokeWidth="18" fill="none" opacity=".8" strokeLinecap="round" />
                </svg>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ===================== KHU HỌC ===================== */}
      {phase === "learn" && (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mx-auto max-w-6xl space-y-8 px-4 pb-28 pt-10">
          <section className="text-center">
            <h1 className="font-display text-4xl font-black text-[#F8FAFC] drop-shadow-[0_4px_14px_rgba(12,74,110,.6)] sm:text-5xl">{t("home.hero")}</h1>
            <p className="mx-auto mt-2 max-w-xl font-medium text-[#F8FAFC]/90 drop-shadow">{t("home.heroSub")}</p>
            {streak && <p className="mx-auto mt-3 w-fit rounded-full bg-slate-900/35 px-4 py-1.5 text-sm font-bold text-amber-200 backdrop-blur">⛵ {t("streak.tip").replace("{n}", String(streak.count))}</p>}
            <div className="mx-auto mt-6 max-w-2xl text-left">
              <SearchBox
                onSubmit={(q) => navigate(`/dictionary?q=${encodeURIComponent(q)}`)}
                onPick={(item) => ("id" in item ? navigate(`/dictionary?id=${encodeURIComponent(String(item.id))}`) : navigate(`/dictionary?q=${encodeURIComponent(item.hanzi)}`))}
              />
            </div>
          </section>

          <section className="glass rounded-[2rem] p-5 sm:p-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-sea-900">🎣 {t("home.today")}</h2>
              <button onClick={() => { setDaily(null); setPhase("idle"); }} className="rounded-full bg-sea-100 px-3 py-1.5 text-xs font-bold text-sea-800 hover:bg-sea-200">{t("home.replay")}</button>
            </div>
            {daily ? (
              <button onClick={() => navigate(`/dictionary?id=${encodeURIComponent(daily.idiom.id)}`)} className="block w-full">
                <FishCard data={daily} compact />
              </button>
            ) : (
              <div className="py-4 text-center">
                <button onClick={() => setPhase("idle")} className="rounded-full bg-amber-500 px-6 py-3 font-black text-white shadow-lg">🎣 {t("fish.cast")}</button>
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-black text-[#F8FAFC] drop-shadow">🐚 {t("home.random")}</h2>
              <button onClick={loadCards} className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-sea-800 shadow">↻ {t("home.more")}</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards === null
                ? Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-36 rounded-3xl" />)
                : cards.map((c) => (
                    <button key={c.id} onClick={() => navigate(`/dictionary?id=${encodeURIComponent(c.id)}`)} className="water-card wave-hover group rounded-3xl p-5 text-left">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-han text-3xl font-black tracking-widest text-sea-900 group-hover:text-amber-600">{c.hanzi}</p>
                        {hskLabel(c.hsk_level) && <span className="rounded-lg bg-sea-100 px-2 py-0.5 text-[11px] font-bold text-sea-700">{hskLabel(c.hsk_level)}</span>}
                      </div>
                      <p className="mt-1 font-semibold text-sea-600">{c.pinyin}</p>
                      <p className={`mt-2 line-clamp-2 text-sm text-sea-800/85 ${zh ? "font-han" : ""}`}>{zh ? c.meaning_cn || c.meaning_vn : c.meaning_vn || c.meaning_cn}</p>
                    </button>
                  ))}
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <button key={f.href} onClick={() => navigate(f.href)} className="water-card wave-hover flex flex-col items-start gap-2 rounded-3xl p-5 text-left">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sea-100 text-2xl">{f.icon}</span>
                <p className="text-lg font-black text-sea-900">{t(f.title)}</p>
                <p className="text-sm text-sea-700">{t(f.desc)}</p>
              </button>
            ))}
          </section>
        </motion.div>
      )}
    </div>
  );
}
