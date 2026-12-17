"use client";

import { useEffect, useRef, useState } from "react";
import type HanziWriterType from "hanzi-writer";
import { useLang } from "@/lib/i18n";
import { speak } from "@/lib/client";
import type { CharInfo } from "@/lib/types";
import { Bubbles } from "../Decor";

import { Icon } from "@/components/pixel/Pixel";
interface CharData {
  strokes: string[];
}

const cache = new Map<string, Promise<CharData>>();
function loadChar(c: string): Promise<CharData> {
  if (!cache.has(c)) {
    cache.set(
      c,
      fetch(`/api/strokes/${encodeURIComponent(c)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .catch(() => fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encodeURIComponent(c)}.json`).then((r) => r.json()))
    );
  }
  return cache.get(c)!;
}

/** Bảng phân tích 4 chữ Hán + luyện viết (Hanzi Writer) */
export default function CharPanel({ chars, meanings }: { chars: CharInfo[]; meanings: Record<string, string> }) {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const [idx, setIdx] = useState(0);
  const [data, setData] = useState<CharData | null>(null);
  const [practice, setPractice] = useState<"off" | "on" | "done">("off");
  const [mistakes, setMistakes] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriterType | null>(null);
  const cur = chars[idx];

  useEffect(() => {
    setIdx(0);
  }, [chars]);

  useEffect(() => {
    if (!cur || !box.current) return;
    let cancelled = false;
    setData(null);
    setPractice("off");
    box.current.innerHTML = "";
    import("hanzi-writer").then(({ default: HanziWriter }) => {
      if (cancelled || !box.current) return;
      const size = box.current.clientWidth || 220;
      writer.current = HanziWriter.create(box.current, cur.char, {
        width: size,
        height: size,
        padding: 12,
        strokeColor: "#0277bd",
        radicalColor: "#ff7043",
        outlineColor: "#d7eef5",
        highlightColor: "#ff7043",
        drawingColor: "#0b3d66",
        strokeAnimationSpeed: 1.1,
        delayBetweenStrokes: 220,
        showCharacter: false,
        charDataLoader: (c, onLoad, onError) => {
          loadChar(c).then((d) => onLoad(d as never)).catch(onError);
        },
        onLoadCharDataSuccess: () => writer.current?.animateCharacter(),
      });
    });
    loadChar(cur.char).then((d) => !cancelled && setData(d)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cur]);

  if (!cur) return null;

  const replay = () => {
    setPractice("off");
    writer.current?.cancelQuiz();
    writer.current?.showCharacter();
    writer.current?.hideCharacter();
    writer.current?.animateCharacter();
  };
  const startPractice = () => {
    setMistakes(0);
    setPractice("on");
    writer.current?.hideCharacter();
    writer.current?.quiz({
      showHintAfterMisses: 2,
      onMistake: () => setMistakes((m) => m + 1),
      onComplete: (s) => {
        setMistakes(s.totalMistakes);
        setPractice("done");
      },
    });
  };

  return (
    <aside id="chars" className="water-card relative overflow-hidden rounded-sm p-5">
      <Bubbles count={6} className="opacity-60" />
      <h3 className="relative mb-3 flex items-center gap-2 font-black text-sea-800"><Icon n="pencil" /> {t("c.title")}</h3>

      <div className="relative mb-4 grid grid-cols-4 gap-2">
        {chars.map((c, i) => (
          <button
            key={i}
            onClick={() => setIdx(i)}
            className={`font-han rounded-sm py-2 text-2xl font-bold transition ${i === idx ? "bg-sea-700 text-white shadow-lg" : "bg-white text-sea-800 ring-2 ring-black hover:bg-sea-50"}`}
          >
            {c.char}
          </button>
        ))}
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[240px]">
        <div ref={box} className="mizige h-full w-full rounded-sm" />
        <button onClick={replay} title={t("c.replay")} className="nb-press absolute right-2 top-2 z-10 grid h-10 w-10 place-items-center rounded-sm border-2 border-black bg-coral text-lg text-ink shadow-[3px_3px_0_#000]">
          <Icon n="reload" />
        </button>
      </div>
      {practice !== "off" && (
        <p className={`relative mt-2 text-center text-sm font-semibold ${practice === "done" ? "text-emerald-700" : "text-sea-700"}`}>
          {practice === "done" ? `${t("c.done")} (${mistakes} ${t("c.mistakes")})` : `${t("c.practicing")} · ${mistakes} ${t("c.mistakes")}`}
        </p>
      )}

      <dl className="relative mt-4 space-y-2 text-sm">
        <div className="flex items-center justify-between rounded-sm bg-white px-3 py-2 border-2 border-black">
          <dt className="text-sea-700">Pinyin</dt>
          <dd className="flex items-center gap-2 font-bold text-sea-900">
            {cur.pinyin}
            <button onClick={() => speak(cur.char)} aria-label="Nghe"><Icon n="volume" /></button>
          </dd>
        </div>
        {!zh && <div className="flex items-center justify-between rounded-sm bg-amber-50 px-3 py-2 border-2 border-black">
          <dt className="text-amber-800">{t("c.hanviet")}</dt>
          <dd className="font-black capitalize text-amber-900">{cur.hanviet || "—"}</dd>
        </div>}
        {!zh && meanings[cur.char] && (
          <div className="flex items-center justify-between gap-3 rounded-sm bg-white px-3 py-2 border-2 border-black">
            <dt className="shrink-0 text-sea-700">{t("c.form")}</dt>
            <dd className="text-right font-semibold text-sea-900">{meanings[cur.char]}</dd>
          </div>
        )}
        <div className="flex items-center justify-between rounded-sm bg-white px-3 py-2 border-2 border-black">
          <dt className="text-sea-700">{t("c.strokes")}</dt>
          <dd className="font-bold text-sea-900">{data ? data.strokes.length : "…"}</dd>
        </div>
        <div className="rounded-sm bg-white px-3 py-2 border-2 border-black">
          <dt className="mb-2 text-sea-700">{t("c.order")}</dt>
          <dd className="scrollbar-thin flex gap-1 overflow-x-auto pb-1">
            {data
              ? data.strokes.map((_, k) => (
                  <svg key={k} viewBox="0 0 1024 1024" className="h-9 w-9 shrink-0 rounded-sm bg-ivory">
                    <g transform="translate(0, 900) scale(1, -1)">
                      {data.strokes.slice(0, k + 1).map((p, j) => (
                        <path key={j} d={p} fill={j === k ? "#ff7043" : "#0277bd"} />
                      ))}
                      {data.strokes.slice(k + 1).map((p, j) => (
                        <path key={`o${j}`} d={p} fill="#e3f2f7" />
                      ))}
                    </g>
                  </svg>
                ))
              : <span className="skeleton h-9 w-full rounded-sm" />}
          </dd>
        </div>
      </dl>

      <button
        onClick={startPractice}
        className="nb-press relative mt-4 min-h-11 w-full rounded-sm border-3 border-black bg-kelp py-3 font-black text-ink shadow-[4px_4px_0_#000]"
      >
        <Icon n="pencil" /> {t("c.practice")}
      </button>
    </aside>
  );
}
