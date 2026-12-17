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

import { Icon, type IconName } from "@/components/pixel/Pixel";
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
  { href: "/polish", icon: "pen" as IconName, title: "nav.polish", desc: "home.f.polish" },
  { href: "/exercises", icon: "notes" as IconName, title: "nav.exercise", desc: "home.f.ex" },
  { href: "/flashcards", icon: "cards" as IconName, title: "nav.flash", desc: "home.f.flash" },
];

export default function Home() {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const { user, userLoaded, navigate, streak, toast } = useApp();
  const [phase, setPhase] = useState<Phase>("boot");
  const [pose, setPose] = useState<Pose>("idle");
  const [bite, setBite] = useState(false);
  // desktop (≥1024px): cảnh lệch phải, nội dung bên trái
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const upd = () => setWide(mq.matches);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, []);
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
    <div className="relative min-h-[calc(100vh-var(--nav-h))]">
      {/* ===================== CẢNH RA KHƠI ===================== */}
      {stageVisible && (
        <div className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-30 overflow-hidden">
          {/* KHỐI NỘI DUNG (tách khỏi cảnh): desktop bên trái, mobile phía trên */}
          <AnimatePresence>
            {(phase === "idle" || phase === "fishing") && (
              <motion.header
                key="title"
                className="content-plate absolute left-1/2 top-3 z-20 w-[min(92vw,30rem)] -translate-x-1/2 px-4 py-3 text-center lg:left-[5vw] lg:top-[10vh] lg:w-[min(36rem,40vw)] lg:translate-x-0 lg:p-7 lg:text-left"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -30 }}
              >
                <h1 className="font-display text-3xl font-black leading-tight text-ink sm:text-4xl lg:text-6xl">{t("fish.title")}</h1>
                <p className="mt-1.5 text-base font-semibold leading-snug text-ink/85 lg:mt-3 lg:text-xl">{t("fish.sub")}</p>
                <div className="mt-2.5 flex min-h-9 flex-wrap items-center justify-center gap-2 lg:mt-4 lg:justify-start">
                  {bite ? (
                    <span className="rounded-sm border-3 border-black bg-coral px-4 py-1.5 text-base font-black text-ink shadow-[3px_3px_0_#000] lg:text-xl"><Icon n="rod" /> {t("fish.biting")}</span>
                  ) : phase === "fishing" && pose === "reel" ? (
                    <span className="rounded-sm border-2 border-black bg-white px-3 py-1.5 text-sm font-black text-ink shadow-[3px_3px_0_#000]">{t("fish.reeling")}</span>
                  ) : (
                    streak && <span className="rounded-sm border-2 border-black bg-buoy px-3 py-1.5 text-sm font-black text-ink shadow-[3px_3px_0_#000]"><Icon n="sail" /> {t("streak.tip").replace("{n}", String(streak.count))}</span>
                  )}
                </div>
                {phase === "idle" && (
                  <div className="mt-6 hidden flex-col items-start gap-3 lg:flex">
                    <button onClick={startFishing} className="nb-press animate-glow rounded-sm border-4 border-black bg-buoy px-10 py-4 text-2xl font-black text-ink shadow-[4px_4px_0_#000]">
                      <Icon n="rod" /> {t("fish.cast")}
                    </button>
                    <button onClick={skip} className="min-h-11 px-1 text-sm font-bold text-deep underline underline-offset-4">{t("fish.skip")}</button>
                  </div>
                )}
              </motion.header>
            )}
          </AnimatePresence>

          {/* CẢNH: thuyền + ngư dân nổi đúng mép nước (62% chiều cao màn hình); desktop dời sang phải */}
          <motion.div
            className="absolute left-1/2 w-[min(860px,118vw)] lg:left-[44vw] lg:w-[min(860px,56vw)]"
            style={{ top: "calc(62vh - var(--nav-h))", x: wide ? "0%" : "-50%", y: "-77%" }}
            animate={phase === "sailing" ? { x: "70%", opacity: 0 } : { x: wide ? "0%" : "-50%", opacity: 1 }}
            transition={{ duration: phase === "sailing" ? 0.9 : 0.4, ease: "easeIn" }}
          >
            <FishingStage pose={pose} showHooked={pose === "reel"} />
          </motion.div>

          {/* mobile: nút thả cần đặt dưới mặt nước, không đè lên thuyền */}
          {phase === "idle" && (
            <div className="absolute inset-x-0 bottom-[6vh] z-20 flex flex-col items-center gap-2 lg:hidden">
              <button onClick={startFishing} className="nb-press animate-glow rounded-sm border-4 border-black bg-buoy px-9 py-3.5 text-xl font-black text-ink shadow-[4px_4px_0_#000]">
                <Icon n="rod" /> {t("fish.cast")}
              </button>
              <button onClick={skip} className="min-h-11 rounded-sm border-2 border-black bg-white px-3 text-sm font-bold text-ink underline underline-offset-4 shadow-[3px_3px_0_#000]">{t("fish.skip")}</button>
            </div>
          )}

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
              <button onClick={() => { setDaily(null); setPhase("idle"); }} className="nb-press min-h-9 rounded-sm border-2 border-black bg-buoy px-3 py-1.5 text-xs font-black text-ink shadow-[3px_3px_0_#000]">{t("home.replay")}</button>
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
              <button onClick={loadCards} className="nb-press min-h-9 rounded-sm border-2 border-black bg-white px-3 py-1.5 text-xs font-black text-ink shadow-[3px_3px_0_#000]"><Icon n="reload" /> {t("home.more")}</button>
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
