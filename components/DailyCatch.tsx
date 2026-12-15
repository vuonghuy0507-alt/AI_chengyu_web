"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import { api, copyText, speak } from "@/lib/client";
import { hskLabel } from "@/lib/types";
import { useApp } from "./AppProvider";
import FishingScene, { type FishPhase } from "./FishingScene";

export interface DailyData {
  idiom: { id: string; hanzi: string; pinyin: string; meaning_vn: string; hsk_level: string | number | null };
  hanviet: string;
  wish: string;
}

export function DailyCard({ data, compact = false }: { data: DailyData; compact?: boolean }) {
  const hsk = hskLabel(data.idiom.hsk_level);
  return (
    <div className={`text-center ${compact ? "" : "px-2"}`}>
      <div className="flex items-center justify-center gap-2">
        <p className={`font-han font-black tracking-[0.2em] text-coral drop-shadow-sm ${compact ? "text-4xl" : "text-5xl sm:text-6xl"}`}>
          {data.idiom.hanzi}
        </p>
        <button onClick={() => speak(data.idiom.hanzi)} className="rounded-full bg-white/70 p-2 text-lg shadow hover:scale-110" aria-label="Nghe phát âm">🔊</button>
      </div>
      <p className="mt-2 text-lg font-semibold text-sea-700">{data.idiom.pinyin}</p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-xs">
        {data.hanviet && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">Hán Việt: {data.hanviet}</span>}
        {hsk && <span className="rounded-full bg-sea-100 px-2.5 py-0.5 font-bold text-sea-700">{hsk}</span>}
      </div>
      <p className="mx-auto mt-3 max-w-md text-sea-900">{data.idiom.meaning_vn}</p>
      <div className="mx-auto mt-4 max-w-md rounded-2xl bg-gradient-to-r from-coral/10 to-amber-100/60 p-3 text-sm font-medium italic text-coral-dark ring-1 ring-coral/20">
        🐠 {data.wish}
      </div>
    </div>
  );
}

export default function DailyCatch({ onDone }: { onDone: (d: DailyData | null) => void }) {
  const { t } = useLang();
  const { toast, navigate } = useApp();
  const [phase, setPhase] = useState<FishPhase>("idle");
  const [data, setData] = useState<DailyData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const cast = async () => {
    if (phase !== "idle") return;
    setErr(null);
    setPhase("casting");
    const minWait = new Promise((r) => setTimeout(r, 2600));
    setTimeout(() => setPhase((p) => (p === "casting" ? "biting" : p)), 900);
    try {
      const [d] = await Promise.all([api<DailyData>("/api/daily", { json: {} }), minWait]);
      setData(d);
      setPhase("caught");
    } catch (e) {
      setErr((e as Error).message);
      setPhase("idle");
    }
  };

  const message = data ? `🎣 成语之洋 — ${data.idiom.hanzi} (${data.idiom.pinyin})\n${data.idiom.meaning_vn}\n${data.wish}` : "";

  return (
    <div className="fixed inset-0 z-[80] overflow-hidden">
      <FishingScene phase={phase} />

      <div className="relative z-10 flex h-full flex-col items-center px-4">
        <header className="mt-[4vh] text-center sm:mt-[6vh]">
          <p className="text-xs font-bold uppercase tracking-[0.35em] text-white drop-shadow">Daily Catch · 每日一钓</p>
          <h1
            className="font-display text-4xl font-black text-white sm:text-7xl"
            style={{ textShadow: "0 4px 0 rgba(2,119,189,.45), 0 12px 28px rgba(1,87,155,.5)" }}
          >
            {t("fish.title")}
          </h1>
          <p className="mt-2 text-sm font-semibold text-white drop-shadow sm:text-base">{t("fish.sub")}</p>
        </header>

        <div className="mt-auto mb-[8vh] flex flex-col items-center gap-3">
          {phase !== "caught" && (
            <button
              onClick={cast}
              disabled={phase !== "idle"}
              className={`rounded-full border-4 border-white/80 bg-gradient-to-b from-amber-300 to-coral-dark px-10 py-4 text-xl font-black text-white shadow-[0_8px_0_#bf360c] transition hover:scale-105 active:translate-y-1 active:shadow-[0_3px_0_#bf360c] disabled:cursor-wait sm:text-2xl ${phase === "idle" ? "animate-glow" : ""}`}
            >
              {phase === "idle" ? t("fish.cast") : `🐟 ${t("fish.biting")}`}
            </button>
          )}
          {err && <p className="rounded-full bg-white/90 px-4 py-1 text-sm text-red-600">🦀 {err}</p>}
          {phase === "idle" && (
            <button onClick={() => onDone(null)} className="text-sm font-semibold text-white/90 underline underline-offset-4">
              {t("fish.skip")}
            </button>
          )}
        </div>
      </div>

      {phase === "caught" && data && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-sea-900/30 p-4">
          <div className="glass animate-pop relative w-full max-w-lg rounded-[2rem] p-6 sm:p-8">
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 text-6xl animate-bob">🐟</div>
            <p className="mb-3 text-center text-xs font-bold uppercase tracking-[0.3em] text-sea-600">
              {t("fish.caught")} · {t("home.today")}
            </p>
            <DailyCard data={data} />
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button onClick={() => onDone(data)} className="wave-hover rounded-full bg-gradient-to-r from-coral to-coral-dark px-6 py-3 font-bold text-white shadow-lg">
                ✨ {t("fish.accept")}
              </button>
              <button
                onClick={async () => { if (await copyText(message)) toast(t("toast.copied")); }}
                className="wave-hover rounded-full bg-white px-5 py-3 font-semibold text-sea-700 shadow ring-1 ring-sea-200"
              >
                📋 {t("fish.copy")}
              </button>
              <button
                onClick={() => { onDone(data); navigate(`/dictionary?id=${encodeURIComponent(data.idiom.id)}`); }}
                className="wave-hover rounded-full bg-white px-5 py-3 font-semibold text-sea-700 shadow ring-1 ring-sea-200"
              >
                🔎 {t("fish.detail")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
