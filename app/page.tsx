"use client";

import { useEffect, useState } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { lsGet, lsSet, todayKey } from "@/lib/client";
import { useApp } from "@/components/AppProvider";
import DailyCatch, { DailyCard, type DailyData } from "@/components/DailyCatch";
import { Bubbles, Dolphin, Fish, OctoMascot, Shell, Starfish, WaveStrip } from "@/components/Decor";

interface DailyStore {
  date: string;
  data: DailyData | null;
}

const FEATURES: { key: DictKey; href: string; icon: React.ReactNode; title: DictKey }[] = [
  { key: "home.f.dict", href: "/dictionary", title: "nav.dict", icon: <Shell className="h-12 w-12" /> },
  { key: "home.f.flash", href: "/flashcards", title: "nav.flash", icon: <Dolphin className="h-12 w-16" /> },
  { key: "home.f.ex", href: "/exercises", title: "nav.exercise", icon: <Starfish className="h-12 w-12" /> },
  { key: "home.f.chat", href: "#chat", title: "chat.title", icon: <OctoMascot className="h-12 w-12" /> },
];

export default function Home() {
  const { t } = useLang();
  const { user, userLoaded, navigate, openChat } = useApp();
  const [showGame, setShowGame] = useState(false);
  const [daily, setDaily] = useState<DailyData | null>(null);
  const [q, setQ] = useState("");
  const storeKey = user ? `chengyu:daily:${user.id}` : null;

  // Giai đoạn 0: kiểm tra last_play_date — chỉ hiện trò chơi 1 lần mỗi ngày
  useEffect(() => {
    if (!userLoaded || !storeKey) return;
    const s = lsGet<DailyStore | null>(storeKey, null);
    if (s?.date === todayKey()) {
      setDaily(s.data);
      setShowGame(false);
    } else setShowGame(true);
  }, [userLoaded, storeKey]);

  const finishGame = (d: DailyData | null) => {
    if (storeKey) {
      const prev = lsGet<DailyStore | null>(storeKey, null);
      const data = d || (prev?.date === todayKey() ? prev.data : null);
      lsSet(storeKey, { date: todayKey(), data });
      setDaily(data);
    }
    setShowGame(false);
  };

  return (
    <div className="relative">
      {showGame && <DailyCatch onDone={finishGame} />}

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-sea-500 via-sea-600 to-sea-800 pb-24 pt-14 text-white">
        <Bubbles count={16} />
        <Fish className="animate-float absolute left-[6%] top-[60%] hidden h-10 w-16 sm:block" />
        <Fish className="animate-float absolute right-[8%] top-[30%] hidden h-8 w-12 sm:block" body="#80deea" fin="#e1f5fe" />
        <div className="relative mx-auto max-w-4xl px-4 text-center">
          <p className="font-han text-2xl font-black tracking-wider text-amber-200 drop-shadow sm:text-3xl">
            “成”风破浪，“语”你前行
          </p>
          <h1 className="mt-3 font-display text-4xl font-black sm:text-6xl" style={{ textShadow: "0 6px 24px rgba(1,87,155,.5)" }}>
            {t("home.hero")}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-white/90">{t("home.heroSub")}</p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/dictionary${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
            }}
            className="mx-auto mt-8 flex max-w-2xl items-center gap-2 rounded-full bg-white p-2 pl-5 shadow-2xl ring-4 ring-sea-200/60"
          >
            <Starfish className="h-7 w-7 shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("search.ph")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sea-900 outline-none placeholder:text-sea-700/50"
            />
            <button className="wave-hover shrink-0 rounded-full bg-gradient-to-r from-coral to-coral-dark px-5 py-3 text-sm font-bold text-white shadow sm:px-7">
              {t("home.search")}
            </button>
          </form>
        </div>
        <WaveStrip className="bottom-0" fill="#e0f7fa" height={50} duration={14} />
      </section>

      <div className="relative mx-auto -mt-10 max-w-6xl space-y-10 px-4 pb-24">
        {/* Thông điệp hôm nay */}
        <section className="glass relative rounded-[2rem] p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl font-black text-sea-800">
              <span className="text-2xl">🎣</span> {t("home.today")}
            </h2>
            <button onClick={() => setShowGame(true)} className="rounded-full bg-sea-100 px-3 py-1.5 text-xs font-bold text-sea-700 hover:bg-sea-200">
              {t("home.replay")}
            </button>
          </div>
          {daily ? (
            <DailyCard data={daily} compact />
          ) : (
            <div className="py-6 text-center text-sea-700">
              <button onClick={() => setShowGame(true)} className="wave-hover rounded-full bg-gradient-to-r from-coral to-coral-dark px-6 py-3 font-bold text-white shadow-lg">
                {t("fish.cast")}
              </button>
            </div>
          )}
        </section>

        {/* Tính năng */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <button
              key={f.key}
              onClick={() => (f.href === "#chat" ? openChat() : navigate(f.href))}
              className="water-card wave-hover group flex flex-col items-start gap-3 rounded-3xl p-5 text-left"
            >
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white shadow-inner">{f.icon}</div>
              <p className="text-lg font-black text-sea-800">{t(f.title)}</p>
              <p className="text-sm text-sea-700">{t(f.key)}</p>
              <span className="mt-auto text-sm font-bold text-coral group-hover:translate-x-1">→</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
