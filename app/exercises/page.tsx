"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { api, copyText, downloadText } from "@/lib/client";
import { BLANK, normAnswer, type DescQ, type DragQ, type ExerciseSet, type FillQ, type TfQ } from "@/lib/exercise";
import type { IdiomLite } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { Bubbles, Starfish } from "@/components/Decor";
import SearchBox from "@/components/dict/SearchBox";
import ExerciseExplanation from "@/components/ExerciseExplanation";

import { Icon } from "@/components/pixel/Pixel";
import { deckName, type DeckInfo } from "@/components/SaveToDeck";
type Picked = Pick<IdiomLite, "id" | "hanzi" | "pinyin">;
/** Tối đa số thành ngữ mỗi lần tạo bài tập (khớp với API) */
const MAX_PICK = 30;

/* ============================ DẠNG 1: ĐIỀN CHỮ ============================ */
function FillItem({ q, n, value, checked, onChange, onCheck }: { q: FillQ; n: number; value: string[]; checked: boolean; onChange: (v: string[]) => void; onCheck: () => void }) {
  const { t } = useLang();
  const chars = [...q.hanzi];
  const answers = q.blanks.map((b) => chars[b]);
  const ok = checked && answers.every((a, k) => value[k] === a);
  const put = (c: string) => {
    if (checked) return;
    const v = [...value];
    const k = v.findIndex((x) => !x);
    if (k === -1) v[v.length - 1] = c;
    else v[k] = c;
    onChange(v);
  };
  return (
    <div className={`rounded-sm bg-white p-4 ring-2 transition border-3 border-black ${checked ? (ok ? "ring-black" : "ring-black") : "ring-black"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-7 w-7 place-items-center rounded-sm bg-sea-600 text-xs font-bold text-ink">{n}</span>
        <div className="flex gap-1.5">
          {chars.map((c, k) => {
            const bi = q.blanks.indexOf(k);
            if (bi === -1) return <span key={k} className="font-han grid h-12 w-12 place-items-center rounded-sm bg-sea-50 text-2xl font-bold text-sea-900">{c}</span>;
            return (
              <input
                key={k}
                value={value[bi] || ""}
                disabled={checked}
                maxLength={2}
                onChange={(e) => {
                  const v = [...value];
                  v[bi] = [...e.target.value].slice(-1)[0] || "";
                  onChange(v);
                }}
                aria-label={`Chữ thứ ${k + 1}`}
                className={`font-han h-12 w-12 rounded-sm border-2 border-dashed text-center text-2xl font-bold outline-none ${checked ? (value[bi] === c ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-red-400 bg-red-50 text-red-700") : "border-coral bg-white text-[#C2410C] focus:border-primary focus:shadow-[3px_3px_0_#1E90FF]"}`}
              />
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {q.options.map((o, k) => (
          <button key={k} disabled={checked} onClick={() => put(o)} className="nb-press shadow-[3px_3px_0_#000] font-han h-10 min-w-10 rounded-sm bg-sea-100 px-2 text-lg font-bold text-sea-800 transition hover:bg-sea-200 disabled:opacity-50 border-2 border-black">
            {o}
          </button>
        ))}
        <button onClick={() => onChange(q.blanks.map(() => ""))} disabled={checked} className="rounded-sm px-2 text-sm text-deep disabled:opacity-40"><Icon n="eraser" /></button>
        <button onClick={onCheck} disabled={checked || value.some((v) => !v)} className="nb-press shadow-[3px_3px_0_#000] ml-auto rounded-sm bg-sea-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40 border-2 border-black">
          {t("ex.check")}
        </button>
      </div>
      {checked && <ExerciseExplanation isCorrect={ok} hanzi={q.hanzi} pinyin={q.pinyin} explanationVi={q.meaning_vn} explanationZh={q.meaning_cn} />}
    </div>
  );
}

/* ============================ DẠNG 4: MIÊU TẢ -> GÕ THÀNH NGỮ ============================ */
function DescItem({ q, n, state, onState }: { q: DescQ; n: number; state: { value: string; tries: number; done: "" | "ok" | "fail" }; onState: (s: { value: string; tries: number; done: "" | "ok" | "fail" }) => void }) {
  const { t, lang } = useLang();
  const [showVi, setShowVi] = useState(false);
  const { value, tries, done } = state;
  const check = () => {
    const v = normAnswer(value);
    if (!v || done) return;
    if (q.accepted.map(normAnswer).includes(v)) onState({ value, tries: tries + 1, done: "ok" });
    else onState({ value, tries: tries + 1, done: "" });
  };
  const wrongNow = !done && tries > 0;
  return (
    <div className={`rounded-sm bg-white p-4 ring-2 border-3 border-black ${done === "ok" ? "ring-black" : done === "fail" ? "ring-black" : wrongNow ? "ring-black" : "ring-black"}`}>
      <div className="flex gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-sm bg-sea-600 text-xs font-bold text-ink">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="font-han text-lg leading-relaxed text-sea-900"><Icon n="book" /> {q.desc_zh || q.desc_vi}</p>
          {lang !== "zh" && q.desc_zh && q.desc_vi && (
            showVi ? (
              <p className="mt-1 text-sm italic text-sea-700">→ {q.desc_vi}</p>
            ) : (
              <button onClick={() => setShowVi(true)} className="mt-1 text-xs font-semibold text-deep underline underline-offset-2">{t("ex.showVi")}</button>
            )
          )}
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); check(); }} className="mt-3 flex flex-wrap gap-2 pl-9">
        <input
          value={value}
          disabled={!!done}
          onChange={(e) => onState({ ...state, value: e.target.value })}
          placeholder={t("ex.descPh")}
          maxLength={12}
          aria-label={t("ex.descPh")}
          className="font-han min-w-0 flex-1 rounded-sm border-2 border-dashed border-coral bg-white px-4 py-2.5 text-xl font-bold tracking-[0.06em] text-sea-900 outline-none focus:border-primary focus:shadow-[3px_3px_0_#1E90FF] disabled:border-solid disabled:border-black sm:max-w-xs"
        />
        <button disabled={!!done || !value.trim()} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-sea-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-40 border-2 border-black">{t("ex.check")}</button>
        {wrongNow && (
          <button type="button" onClick={() => onState({ ...state, done: "fail" })} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-4 py-2 text-sm font-semibold text-red-700 border-2 border-black">
            {t("ex.reveal")}
          </button>
        )}
      </form>
      {wrongNow && (
        <p className="animate-shake ml-9 mt-2 text-sm font-semibold text-red-700">
          <Icon n="close" /> {t("ex.wrong")} — {t("ex.needChars")} {[...q.hanzi].length} {t("ex.chars")} “{[...q.hanzi][0]}…”
        </p>
      )}
      {done && (
        <div className="ml-9">
          <ExerciseExplanation
            isCorrect={done === "ok"}
            hanzi={q.hanzi}
            pinyin={q.pinyin}
            explanationVi={q.meaning_vn}
            explanationZh={q.meaning_cn}
            extraVi={
              q.example ? (
                <p className="mt-2 border-t border-black pt-2 text-sm text-sea-800">
                  <b>{t("ex.example")}:</b> “<span className="font-han">{q.example}</span>”
                  {q.example_vi && <span className="block italic text-deep">→ {q.example_vi}</span>}
                </p>
              ) : null
            }
            extraZh={
              q.example ? (
                <p className="font-han mt-2 border-t border-black pt-2 text-sm text-sea-800">
                  <b>{t("ex.example")}：</b>{q.example}
                </p>
              ) : null
            }
          />
        </div>
      )}
    </div>
  );
}

/* ============================ DẠNG 2: KÉO THẢ ============================ */
function DragSection({ qs, answers, checked, onChange, onCheck }: { qs: DragQ[]; answers: Record<string, string>; checked: boolean; onChange: (a: Record<string, string>) => void; onCheck: () => void }) {
  const { t } = useLang();
  const [sel, setSel] = useState<string | null>(null);
  const pool = useMemo(() => [...new Set(qs.map((q) => q.hanzi))].sort(() => Math.random() - 0.5), [qs]);
  const used = new Set(Object.values(answers));

  const drop = (qid: string, word: string) => {
    if (checked) return;
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(answers)) if (v !== word) next[k] = v;
    next[qid] = word;
    onChange(next);
    setSel(null);
  };

  return (
    <div>
      <p className="mb-3 text-xs font-semibold text-deep"><Icon n="pointer" /> {t("ex.dragHint")}</p>
      <div className="sticky top-20 z-10 mb-4 flex flex-wrap gap-2 rounded-sm border-3 border-black bg-sand p-3 shadow-[4px_4px_0_#000]">
        {pool.map((w) => (
          <button
            key={w}
            draggable={!checked && !used.has(w)}
            onDragStart={(e) => e.dataTransfer.setData("text/plain", w)}
            onClick={() => !checked && !used.has(w) && setSel(sel === w ? null : w)}
            disabled={checked || used.has(w)}
            className={`font-han nb-press cursor-grab rounded-sm px-4 py-2 text-lg font-bold shadow transition active:cursor-grabbing disabled:cursor-default disabled:opacity-30 ${sel === w ? "bg-coral text-ink border-3 border-black" : "bg-white text-sea-800 ring-2 ring-black"}`}
          >
            {w}
          </button>
        ))}
      </div>
      <ol className="space-y-3">
        {qs.map((q, n) => {
          const a = answers[q.id];
          const ok = checked && a === q.hanzi;
          const [before, ...rest] = q.sentence.split(BLANK);
          return (
            <li key={q.id} className={`rounded-sm bg-white p-4 ring-2 border-3 border-black ${checked ? (ok ? "ring-black" : "ring-black") : "ring-black"}`}>
              <div className="flex gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-sm bg-sea-600 text-xs font-bold text-ink">{n + 1}</span>
                <p className="font-han text-lg leading-[2.6rem] text-sea-900">
                  {before}
                  <span
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); drop(q.id, e.dataTransfer.getData("text/plain")); }}
                    onClick={() => {
                      if (sel) drop(q.id, sel);
                      else if (a && !checked) { const next = { ...answers }; delete next[q.id]; onChange(next); }
                    }}
                    className={`mx-1 inline-flex min-w-28 cursor-pointer items-center justify-center rounded-sm border-2 border-dashed px-2 align-middle text-lg font-bold leading-9 ${a ? (checked ? (ok ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-red-400 bg-red-50 text-red-700") : "border-coral bg-coral/10 text-[#C2410C]") : sel ? "animate-pulse border-coral bg-coral/5" : "border-black bg-sea-50 text-sea-400"}`}
                  >
                    {a || "＿＿＿＿"}
                  </span>
                  {rest.join(BLANK)}
                </p>
              </div>
              {checked && (
                <div className="pl-9">
                  <ExerciseExplanation
                    isCorrect={ok}
                    hanzi={q.hanzi}
                    explanationVi={q.vi ? `${t("ex.translate")}: ${q.vi}` : q.meaning_vn}
                    explanationZh={q.meaning_cn ? `“${q.hanzi}”：${q.meaning_cn}` : ""}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button onClick={onCheck} disabled={checked || Object.keys(answers).length === 0} className="nb-press shadow-[3px_3px_0_#000] mt-4 rounded-sm bg-sea-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40 border-2 border-black">
        {t("ex.checkAll")}
      </button>
    </div>
  );
}

/* ============================ DẠNG 3: ĐÚNG / SAI ============================ */
function TfItem({ q, n, value, onPick }: { q: TfQ; n: number; value: boolean | undefined; onPick: (v: boolean) => void }) {
  const { t } = useLang();
  const answered = value !== undefined;
  const ok = answered && value === q.correct;
  const parts = q.sentence.split(q.hanzi);
  return (
    <div className={`rounded-sm bg-white p-4 ring-2 border-3 border-black ${answered ? (ok ? "ring-black" : "ring-black") : "ring-black"}`}>
      <div className="flex gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-sm bg-sea-600 text-xs font-bold text-ink">{n}</span>
        <p className="font-han text-lg leading-relaxed text-sea-900">
          {parts.map((p, k) => (
            <span key={k}>{p}{k < parts.length - 1 && <b className="text-[#C2410C] underline decoration-wavy underline-offset-4">{q.hanzi}</b>}</span>
          ))}
        </p>
      </div>
      <div className="mt-3 flex gap-2 pl-9">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            disabled={answered}
            onClick={() => onPick(v)}
            className={`flex-1 rounded-sm py-2.5 text-sm font-black tracking-wider transition sm:flex-none sm:px-8 ${
              answered && value === v
                ? ok ? "bg-emerald-500 text-ink" : "bg-red-500 text-ink"
                : answered && q.correct === v
                  ? "bg-emerald-100 text-emerald-700 ring-2 ring-black"
                  : v ? "bg-emerald-50 text-emerald-700 ring-2 ring-black hover:bg-emerald-100" : "bg-red-50 text-red-700 ring-2 ring-black hover:bg-red-100"
            }`}
          >
            {v ? <><Icon n="check" /> {t("ex.true")}</> : <><Icon n="close" /> {t("ex.false")}</>}
          </button>
        ))}
      </div>
      {answered && (
        <div className="ml-9">
          <ExerciseExplanation
            isCorrect={ok}
            explanationVi={`${t("ex.answer")}: ${q.correct ? "Đúng" : "Sai"}. ${q.explanation_vi}`.trim()}
            explanationZh={q.explanation_zh ? `答案：${q.correct ? "对" : "错"}。${q.explanation_zh}` : ""}
          />
        </div>
      )}
    </div>
  );
}

/* ============================ TRANG ============================ */
function ExercisesInner() {
  const { t, lang } = useLang();
  const { toast } = useApp();
  const params = useSearchParams();
  const [source, setSource] = useState<"flash" | "pick" | null>(params.get("src") === "flash" ? "flash" : null);
  const [flash, setFlash] = useState<Picked[] | null>(null);
  const [selected, setSelected] = useState<Picked[]>([]);
  const [decks, setDecks] = useState<DeckInfo[]>([]);
  const [deckId, setDeckId] = useState<string>(params.get("deck") || "");
  const [set, setSet] = useState<ExerciseSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [fillAns, setFillAns] = useState<Record<string, string[]>>({});
  const [fillChecked, setFillChecked] = useState<Record<string, boolean>>({});
  const [dragAns, setDragAns] = useState<Record<string, string>>({});
  const [dragChecked, setDragChecked] = useState(false);
  const [tfAns, setTfAns] = useState<Record<string, boolean>>({});
  type DescState = { value: string; tries: number; done: "" | "ok" | "fail" };
  const [descSt, setDescSt] = useState<Record<string, DescState>>({});

  useEffect(() => {
    if (source !== "flash") return;
    api<{ decks: DeckInfo[] }>("/api/decks")
      .then((r) => setDecks(r.decks || []))
      .catch(() => setDecks([]));
  }, [source]);

  useEffect(() => {
    if (source !== "flash") return;
    // deckId rỗng = tất cả thẻ đã lưu; có id = chỉ thẻ trong bộ đó
    setFlash(null);
    api<{ items: Picked[] }>(deckId ? `/api/decks?id=${encodeURIComponent(deckId)}` : "/api/saved")
      .then((r) => {
        const items = r.items.map((i) => ({ id: String(i.id), hanzi: i.hanzi, pinyin: i.pinyin }));
        setFlash(items);
        // ?ids=a,b,c: chọn sẵn các thẻ người dùng đã tick ở trang Thẻ ôn tập
        const want = deckId === (params.get("deck") || "") ? (params.get("ids") || "").split(",").filter(Boolean) : [];
        const pre = want.length ? items.filter((i) => want.includes(i.id)) : items;
        setSelected(pre.slice(0, MAX_PICK));
      })
      .catch(() => setFlash([]));
  }, [source, deckId]);

  const selectAll = () => {
    if (!flash?.length) return;
    setSelected(flash.slice(0, MAX_PICK));
    if (flash.length > MAX_PICK) toast(t("ex.capped").split("{n}").join(String(MAX_PICK)), "info");
  };

  const resetAnswers = () => {
    setFillAns({});
    setFillChecked({});
    setDragAns({});
    setDragChecked(false);
    setTfAns({});
    setDescSt({});
  };

  const generate = async () => {
    if (!selected.length) return toast(t("ex.needOne"), "error");
    setBusy(true);
    try {
      const r = await api<ExerciseSet>("/api/exercises", { json: { ids: selected.map((s) => s.id) } });
      resetAnswers();
      setSet(r);
      setTimeout(() => document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const descList = set?.desc || [];
  const total = set ? set.fill.length + set.drag.length + set.tf.length + descList.length : 0;
  const fillCorrect = set ? set.fill.filter((q) => fillChecked[q.id] && q.blanks.every((b, k) => (fillAns[q.id] || [])[k] === [...q.hanzi][b])).length : 0;
  const dragCorrect = set && dragChecked ? set.drag.filter((q) => dragAns[q.id] === q.hanzi).length : 0;
  const tfCorrect = set ? set.tf.filter((q) => tfAns[q.id] === q.correct).length : 0;
  const descCorrect = descList.filter((q) => descSt[q.id]?.done === "ok").length;
  const descAnswered = descList.filter((q) => descSt[q.id]?.done).length;
  const answered = set ? Object.values(fillChecked).filter(Boolean).length + (dragChecked ? set.drag.length : 0) + Object.keys(tfAns).length + descAnswered : 0;
  const correct = fillCorrect + dragCorrect + tfCorrect + descCorrect;
  const done = total > 0 && answered === total;

  const sheetText = (withAnswers: boolean) => {
    if (!set) return "";
    const L: string[] = [`成语之洋 — ${t("ex.title")}`, ""];
    L.push(t("ex.fill"));
    set.fill.forEach((q, k) => {
      const masked = [...q.hanzi].map((c, i) => (q.blanks.includes(i) ? "＿" : c)).join("");
      L.push(`${k + 1}. ${masked}`);
      if (withAnswers) L.push(`   ${t("ex.answer")}: ${q.hanzi} (${q.pinyin}) — ${lang === "zh" ? q.meaning_cn : q.meaning_vn} | ${t("ex.yours")}: ${(fillAns[q.id] || []).join("") || "—"}`);
    });
    L.push("", t("ex.drag"), `${t("ex.cards")}: ${set.drag.map((q) => q.hanzi).join(" / ")}`);
    set.drag.forEach((q, k) => {
      L.push(`${k + 1}. ${q.sentence}`);
      if (withAnswers) L.push(`   ${t("ex.answer")}: ${q.hanzi} | ${t("ex.yours")}: ${dragAns[q.id] || "—"}`);
    });
    L.push("", t("ex.tf"));
    set.tf.forEach((q, k) => {
      L.push(`${k + 1}. ${q.sentence}  (${t("ex.true")} / ${t("ex.false")})`);
      if (withAnswers) L.push(`   ${t("ex.answer")}: ${q.correct ? t("ex.true") : t("ex.false")} | ${t("ex.yours")}: ${tfAns[q.id] === undefined ? "—" : tfAns[q.id] ? t("ex.true") : t("ex.false")} — ${lang === "zh" ? q.explanation_zh : q.explanation_vi}`);
    });
    if (descList.length) {
      L.push("", t("ex.desc"));
      descList.forEach((q, k) => {
        L.push(`${k + 1}. ${q.desc_zh}${q.desc_vi && lang !== "zh" ? ` (${q.desc_vi})` : ""}  → ＿＿＿＿`);
        if (withAnswers) L.push(`   ${t("ex.answer")}: ${q.hanzi} (${q.pinyin}) — ${lang === "zh" ? q.meaning_cn : q.meaning_vn} | ${t("ex.yours")}: ${descSt[q.id]?.value || "—"}`);
      });
    }
    if (withAnswers) L.push("", `${t("ex.score")}: ${correct}/${total}`);
    return L.join("\n");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-8">
      <div className="mb-6 flex items-center gap-3">
        <Starfish className="h-12 w-12 animate-spin-slow" />
        <h1 className="on-sea font-display text-3xl font-black">{t("ex.title")}</h1>
      </div>

      {/* 2 nút chọn nguồn */}
      <div className="grid gap-4 sm:grid-cols-2">
        {(["flash", "pick"] as const).map((s) => (
          <button
            key={s}
            onClick={() => { if (source === s) return; setSource(s); setSelected([]); setFlash(null); }}
            className={`nb-press relative overflow-hidden rounded-sm p-5 text-left transition ${source === s ? "border-3 border-black bg-primary text-ink shadow-[6px_6px_0_#000]" : "water-card text-ink"}`}
          >
            <Bubbles count={5} className="opacity-60" />
            <div className="relative flex items-center gap-3">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-sm border-3 border-black text-2xl text-ink shadow-[3px_3px_0_#000] ${s === "flash" ? "bg-buoy" : "bg-coral"}`}>
                <Icon n={s === "flash" ? "cards" : "pointer"} />
              </span>
              <p className="text-lg font-black leading-snug">{s === "flash" ? t("ex.fromFlash") : t("ex.fromPick")}</p>
            </div>
          </button>
        ))}
      </div>

      {source && (
        <section className="glass animate-pop mt-5 rounded-sm p-5">
          {source === "pick" && (
            <div className="mb-4">
              <SearchBox
                compact
                onPick={(item) => {
                  if (!("id" in item)) return toast(`${item.hanzi}: ${t("search.notInDb")}`, "info");
                  if (selected.some((s) => s.id === String(item.id))) return;
                  if (selected.length >= MAX_PICK) return toast(t("ex.max15"), "info");
                  setSelected((xs) => [...xs, { id: String(item.id), hanzi: item.hanzi, pinyin: item.pinyin }]);
                }}
              />
            </div>
          )}
          {source === "flash" && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm font-bold text-sea-800">
                <Icon n="cards" /> {t("ex.deck")}
                <select
                  value={deckId}
                  onChange={(e) => setDeckId(e.target.value)}
                  className="min-h-10 max-w-[60vw] rounded-sm border-2 border-black bg-white px-2 py-1.5 text-sm font-semibold text-ink shadow-[2px_2px_0_#000]"
                >
                  <option value="">{t("ex.allSaved")}</option>
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {deckName(d, t)} ({d.count})
                    </option>
                  ))}
                </select>
              </label>
              {!!flash?.length && (
                <div className="ml-auto flex gap-2">
                  <button onClick={selectAll} className="nb-press rounded-sm border-2 border-black bg-buoy px-3 py-1.5 text-sm font-bold text-ink shadow-[2px_2px_0_#000]">
                    <Icon n="check" /> {t("ex.selectAll")}
                  </button>
                  <button onClick={() => setSelected([])} disabled={!selected.length} className="nb-press rounded-sm border-2 border-black bg-white px-3 py-1.5 text-sm font-bold text-ink shadow-[2px_2px_0_#000] disabled:opacity-50">
                    <Icon n="close" /> {t("ex.clearAll")}
                  </button>
                </div>
              )}
            </div>
          )}
          {source === "flash" && flash === null && <div className="skeleton h-12 rounded-sm" />}
          {source === "flash" && flash?.length === 0 && <p className="text-sm text-sea-700">{t("ex.emptyFlash")}</p>}
          {source === "flash" && !!flash?.length && (
            <div className="mb-3 flex flex-wrap gap-2">
              {flash.map((f) => {
                const on = selected.some((s) => s.id === f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      if (!on && selected.length >= MAX_PICK) return toast(t("ex.max15"), "info");
                      setSelected((xs) => (on ? xs.filter((x) => x.id !== f.id) : [...xs, f]));
                    }}
                    className={`font-han rounded-sm px-3 py-1.5 text-base font-bold ring-2 transition ${on ? "bg-sea-600 text-ink ring-black" : "bg-white text-sea-700 ring-black"}`}
                  >
                    {on ? <><Icon n="check" /> </> : ""}{f.hanzi}
                  </button>
                );
              })}
            </div>
          )}
          {source === "pick" && (
            <div className="mb-3 flex min-h-10 flex-wrap gap-2">
              {selected.map((s) => (
                <span key={s.id} className="font-han flex items-center gap-1 rounded-sm bg-sea-600 py-1.5 pl-3 pr-1.5 text-base font-bold text-ink border-2 border-black">
                  {s.hanzi}
                  <button onClick={() => setSelected((xs) => xs.filter((x) => x.id !== s.id))} className="grid h-5 w-5 place-items-center rounded-sm bg-white text-xs">×</button>
                </span>
              ))}
              {!selected.length && <span className="text-sm text-deep">{t("ex.pickPh")}</span>}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <span className={`text-sm font-semibold ${selected.length >= MAX_PICK ? "text-[#C2410C]" : "text-sea-700"}`}>{t("ex.selected")}: {selected.length} / {MAX_PICK}</span>
            <button
              onClick={generate}
              disabled={busy || !selected.length}
              className="nb-press ml-auto flex items-center gap-2 rounded-sm bg-sea-600 px-7 py-3.5 font-bold text-ink shadow-lg disabled:opacity-50 border-2 border-black"
            >
              {busy ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-sm border-2 border-black border-t-transparent" /> {t("ex.generating")}
                </>
              ) : (
                <><Icon n="waves" /> {t("ex.generate")}</>
              )}
            </button>
          </div>
        </section>
      )}

      {set && (
        <div id="workspace" className="mt-8 scroll-mt-24 space-y-8">
          {/* Thanh tiến độ & điểm */}
          <div className="glass sticky top-[4.6rem] z-20 rounded-sm p-4">
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-bold text-sea-800">
                <Icon n="trophy" /> {t("ex.score")}: <span className="text-[#C2410C]">{correct}</span>/{total}
              </p>
              {set.source !== "ai" && <span className="rounded-sm bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border-2 border-black">{set.source === "local" ? t("ex.srcLocal") : t("ex.srcMixed")}</span>}
              {set.source === "ai" && <span className="ai-badge rounded-sm px-2 py-0.5 text-[11px] font-bold"><Icon n="sparkles" /> AI</span>}
              <div className="ml-auto flex flex-wrap gap-1.5">
                <button onClick={resetAnswers} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-3 py-1.5 text-xs font-semibold text-sea-700 border-2 border-black"><Icon n="repeat" /> {t("ex.reset")}</button>
                <button onClick={generate} disabled={busy} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-3 py-1.5 text-xs font-semibold text-sea-700 disabled:opacity-50 border-2 border-black"><Icon n="repeat" /> {t("ex.regen")}</button>
                <button onClick={async () => { if (await copyText(sheetText(false))) toast(t("toast.copied")); }} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-3 py-1.5 text-xs font-semibold text-sea-700 border-2 border-black"><Icon n="copy" /> {t("ex.copy")}</button>
                <button onClick={() => downloadText("ket-qua-bai-tap.txt", sheetText(true))} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-3 py-1.5 text-xs font-semibold text-sea-700 border-2 border-black"><Icon n="download" /> {t("ex.download")}</button>
              </div>
            </div>
            <div className="mt-3 h-4 overflow-hidden rounded-sm border-2 border-black bg-white">
              <div className="h-full border-r-2 border-black bg-kelp transition-all duration-150" style={{ width: `${total ? (answered / total) * 100 : 0}%` }} />
            </div>
            {done && <p className="animate-pop mt-2 text-center font-black text-emerald-700"><Icon n="party" /> {t("ex.done")} {Math.round((correct / total) * 100)}%</p>}
          </div>

          <section>
            <h2 className="on-sea mb-3 text-xl font-black"><Icon n="pencil" /> {t("ex.fill")}</h2>
            <div className="space-y-3">
              {set.fill.map((q, k) => (
                <FillItem
                  key={q.id}
                  q={q}
                  n={k + 1}
                  value={fillAns[q.id] || q.blanks.map(() => "")}
                  checked={!!fillChecked[q.id]}
                  onChange={(v) => setFillAns((a) => ({ ...a, [q.id]: v }))}
                  onCheck={() => {
                    setFillChecked((c) => ({ ...c, [q.id]: true }));
                    const ok = q.blanks.every((b, i) => (fillAns[q.id] || [])[i] === [...q.hanzi][b]);
                    toast(ok ? t("ex.correct") : t("ex.wrong"), ok ? "success" : "error");
                  }}
                />
              ))}
            </div>
          </section>

          <section>
            <h2 className="on-sea mb-3 text-xl font-black"><Icon n="magnet" /> {t("ex.drag")}</h2>
            <DragSection
              qs={set.drag}
              answers={dragAns}
              checked={dragChecked}
              onChange={setDragAns}
              onCheck={() => {
                setDragChecked(true);
                const c = set.drag.filter((q) => dragAns[q.id] === q.hanzi).length;
                toast(`${c}/${set.drag.length} ${t("ex.correct")}`, c === set.drag.length ? "success" : "info");
              }}
            />
          </section>

          <section>
            <h2 className="on-sea mb-3 text-xl font-black"><Icon n="scale" /> {t("ex.tf")}</h2>
            <div className="space-y-3">
              {set.tf.map((q, k) => (
                <TfItem
                  key={q.id}
                  q={q}
                  n={k + 1}
                  value={tfAns[q.id]}
                  onPick={(v) => {
                    setTfAns((a) => ({ ...a, [q.id]: v }));
                    toast(v === q.correct ? t("ex.correct") : t("ex.wrong"), v === q.correct ? "success" : "error");
                  }}
                />
              ))}
            </div>
          </section>

          {descList.length > 0 && (
            <section>
              <h2 className="on-sea mb-3 text-xl font-black"><Icon n="script" /> {t("ex.desc")}</h2>
              <div className="space-y-3">
                {descList.map((q, k) => (
                  <DescItem
                    key={q.id}
                    q={q}
                    n={k + 1}
                    state={descSt[q.id] || { value: "", tries: 0, done: "" }}
                    onState={(st) => {
                      const prev = descSt[q.id];
                      setDescSt((a) => ({ ...a, [q.id]: st }));
                      if (st.done === "ok" && prev?.done !== "ok") toast(t("ex.correct"));
                      else if (st.tries > (prev?.tries || 0) && !st.done) toast(t("ex.wrong"), "error");
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function ExercisesPage() {
  return (
    <Suspense fallback={<div className="skeleton m-8 h-40 rounded-sm" />}>
      <ExercisesInner />
    </Suspense>
  );
}
