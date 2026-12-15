"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { api, copyText, speak } from "@/lib/client";
import { hskLabel } from "@/lib/types";
import { countHan, ESSAY_LIMIT, type EssaySpan, type ExprItem } from "@/lib/polish";
import { useApp } from "@/components/AppProvider";
import { Bubbles, Dolphin, Fish, Shell, Starfish, WaveStrip } from "@/components/Decor";
import FisherLoading from "@/components/polish/FisherLoading";
import CryingFisher from "@/components/polish/CryingFisher";

type Mode = "expr" | "essay";
const minWait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------- Thẻ san hô (trang chọn) ---------------------------- */
function CoralCard({ title, sub, desc, onClick, tone }: { title: string; sub: string; desc: string; onClick: () => void; tone: "sea" | "coral" }) {
  return (
    <button
      onClick={onClick}
      className={`wave-hover group relative flex min-h-64 flex-col items-center justify-center overflow-hidden rounded-[3rem] p-8 text-center text-white shadow-2xl ring-4 ring-white/80 ${
        tone === "sea" ? "bg-gradient-to-br from-sea-400 via-sea-600 to-sea-800" : "bg-gradient-to-br from-amber-300 via-coral to-pink-500"
      }`}
    >
      <Bubbles count={9} />
      {/* san hô trang trí */}
      <svg viewBox="0 0 120 120" className="absolute -bottom-4 -right-4 h-32 w-32 opacity-40" aria-hidden>
        <path d="M60 118 V70 M60 80 Q40 70 38 46 M60 76 Q80 66 82 40 M38 52 Q26 44 24 28 M82 48 Q96 40 98 22 M60 70 Q58 50 62 30" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" />
      </svg>
      <div className="relative">
        <p className="font-han text-4xl font-black tracking-widest drop-shadow sm:text-5xl">{sub}</p>
        <p className="mt-2 font-display text-2xl font-black sm:text-3xl">{title}</p>
        <p className="mx-auto mt-3 max-w-xs text-sm font-medium text-white/90">{desc}</p>
        <span className="mt-5 inline-block rounded-full bg-white/25 px-5 py-2 text-sm font-bold ring-1 ring-white/50 transition group-hover:bg-white group-hover:text-sea-800">→</span>
      </div>
    </button>
  );
}

/* ---------------------------- 1.1 Làm giàu diễn đạt ---------------------------- */
function ExprCard({ it }: { it: ExprItem }) {
  const { t } = useLang();
  const { toast } = useApp();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (saved || busy) return;
    setBusy(true);
    try {
      await api("/api/save", { json: { idiomId: it.id, save: true } });
      setSaved(true);
      toast(t("toast.saved"));
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setBusy(false);
    }
  };
  const hsk = hskLabel(it.hsk_level);
  return (
    <article className="water-card animate-pop relative flex flex-col overflow-hidden rounded-[2rem] p-6">
      <Bubbles count={4} className="opacity-50" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <h3 className="font-han text-5xl font-black tracking-[0.15em] text-coral">{it.hanzi}</h3>
          <p className="mt-1 text-lg font-semibold text-sea-700">{it.pinyin}</p>
          <div className="mt-1 flex flex-wrap gap-2 text-xs">
            {it.hanviet && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold capitalize text-amber-800">Hán Việt: {it.hanviet}</span>}
            {hsk && <span className="rounded-full bg-sea-100 px-2.5 py-0.5 font-bold text-sea-700">{hsk}</span>}
          </div>
        </div>
        <button onClick={() => speak(it.hanzi)} className="rounded-full bg-white p-2.5 text-lg shadow ring-1 ring-sea-200" aria-label="Nghe">🔊</button>
      </div>
      <p className="relative mt-3 text-sea-900">🇻🇳 {it.meaning_vn || "—"}</p>
      {it.cn_explain && (
        <p className="relative mt-2 rounded-2xl bg-white/80 p-3 text-sm text-sea-900">
          <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wider text-sea-600">🇨🇳 {t("p.cnExplain")}</span>
          <span className="font-han">{it.cn_explain}</span>
        </p>
      )}
      <div className="relative mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          <p className="mb-1 font-bold text-emerald-700">✅ {t("p.good")}</p>
          <p>{it.context_good || "—"}</p>
        </div>
        <div className="rounded-2xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200">
          <p className="mb-1 font-bold text-red-600">⚠️ {t("p.bad")}</p>
          <p>{it.context_bad || "—"}</p>
        </div>
      </div>
      <button
        onClick={save}
        disabled={busy}
        className={`wave-hover relative mt-4 self-start rounded-full px-5 py-2.5 text-sm font-bold shadow ${saved ? "bg-white text-coral ring-2 ring-coral" : "bg-gradient-to-r from-coral to-coral-dark text-white"}`}
      >
        {saved ? `✓ ${t("d.saved")}` : `🐚 ${t("d.save")}`}
      </button>
    </article>
  );
}

function ExprView() {
  const { t } = useLang();
  const { toast } = useApp();
  const [q, setQ] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [items, setItems] = useState<ExprItem[]>([]);

  const run = async () => {
    const query = q.trim();
    if (!query || state === "loading") return;
    setState("loading");
    try {
      const [r] = await Promise.all([api<{ items: ExprItem[] }>("/api/polish/expression", { json: { q: query } }), minWait(1800)]);
      setItems(r.items || []);
      setState("done");
    } catch (e) {
      toast((e as Error).message, "error");
      setState("idle");
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => { e.preventDefault(); run(); }}
        className="flex items-center gap-2 rounded-full border-2 border-sea-200 bg-white p-2 pl-5 shadow-[0_10px_30px_rgba(2,136,209,.18)] focus-within:border-sea-500 focus-within:ring-4 focus-within:ring-sea-200/60"
      >
        <Shell className="h-8 w-8 shrink-0" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("p.exprPh")}
          maxLength={200}
          className="min-w-0 flex-1 bg-transparent py-3 text-base text-sea-900 outline-none placeholder:text-sea-700/45 sm:text-lg"
          aria-label={t("p.expr")}
        />
        <button disabled={!q.trim() || state === "loading"} className="wave-hover shrink-0 rounded-full bg-gradient-to-r from-coral to-coral-dark px-5 py-3 font-bold text-white shadow disabled:opacity-50 sm:px-7">
          🎣 {t("p.find")}
        </button>
      </form>

      {state === "loading" && <FisherLoading text={t("p.fishing")} />}

      {state === "done" && items.length === 0 && (
        <div className="glass animate-pop flex flex-col items-center rounded-[2rem] p-8 text-center">
          <CryingFisher className="h-56 w-56" />
          <p className="mt-2 text-lg font-black text-sea-800">Oops, đại dương to quá tôi chưa tìm được con cá đó</p>
          <p className="font-han text-lg font-bold text-sea-600">哎哟，大洋浩瀚无垠，暂时钓不到那条鱼</p>
          <p className="mt-2 text-sm text-sea-700">{t("p.emptyTry")}</p>
        </div>
      )}

      {state === "done" && items.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          {items.map((it) => (
            <ExprCard key={it.id} it={it} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- 1.2 Thổi hồn văn chương ---------------------------- */
function SpanMark({ span, choice, onChoose }: { span: EssaySpan; choice: number; onChoose: (k: number) => void }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`cursor-pointer rounded-sm px-0.5 underline decoration-[3px] underline-offset-[6px] transition ${choice >= 0 ? "bg-emerald-50 decoration-emerald-500" : "decoration-coral hover:bg-coral/10"}`}
      >
        {span.text}
      </button>
      {open && (
        <span className="glass animate-pop absolute left-1/2 top-full z-30 mt-1 block w-72 -translate-x-1/2 rounded-2xl p-2 text-left font-sans text-sm leading-normal shadow-2xl">
          {span.suggestions.map((s, k) => (
            <button
              key={s.hanzi}
              type="button"
              onClick={() => { onChoose(k); setOpen(false); }}
              className={`block w-full rounded-xl px-3 py-2 text-left transition ${choice === k ? "bg-emerald-100" : "hover:bg-sea-100"}`}
            >
              <span className="flex items-center gap-2">
                <span className="font-han text-lg font-black text-coral">{s.hanzi}</span>
                <span className="text-xs font-semibold text-sea-600">{s.pinyin}</span>
                {choice === k && <span className="ml-auto text-emerald-600">✓</span>}
              </span>
              <span className="block text-xs text-sea-800">{s.meaning_vn}</span>
              {s.replacement !== s.hanzi && <span className="font-han mt-0.5 block text-xs text-sea-600">→ {s.replacement}</span>}
            </button>
          ))}
          <button type="button" onClick={() => { onChoose(-1); setOpen(false); }} className={`mt-1 block w-full rounded-xl px-3 py-1.5 text-left text-xs font-semibold ${choice === -1 ? "bg-sea-100 text-sea-800" : "text-sea-600 hover:bg-sea-50"}`}>
            ↺ {t("p.keep")}
          </button>
        </span>
      )}
    </span>
  );
}

function EssayView() {
  const { t } = useLang();
  const { toast } = useApp();
  const [text, setText] = useState("");
  const [state, setState] = useState<"input" | "loading" | "done">("input");
  const [result, setResult] = useState<{ text: string; spans: EssaySpan[] } | null>(null);
  const [choices, setChoices] = useState<number[]>([]);
  const n = countHan(text);
  const tooLong = n > ESSAY_LIMIT;

  const run = async () => {
    if (!text.trim() || tooLong || state === "loading") return;
    setState("loading");
    try {
      const [r] = await Promise.all([api<{ text: string; spans: EssaySpan[] }>("/api/polish/essay", { json: { text } }), minWait(1500)]);
      setResult(r);
      setChoices(r.spans.map(() => 0)); // mặc định: bản tối ưu sẵn = gợi ý đầu tiên
      setState("done");
    } catch (e) {
      toast((e as Error).message, "error");
      setState("input");
    }
  };

  const pieces = useMemo(() => {
    if (!result) return [];
    const out: ({ kind: "text"; text: string } | { kind: "span"; idx: number })[] = [];
    let pos = 0;
    result.spans.forEach((s, idx) => {
      if (s.start > pos) out.push({ kind: "text", text: result.text.slice(pos, s.start) });
      out.push({ kind: "span", idx });
      pos = s.end;
    });
    if (pos < result.text.length) out.push({ kind: "text", text: result.text.slice(pos) });
    return out;
  }, [result]);

  const improvedText = useMemo(
    () =>
      pieces
        .map((p) => {
          if (p.kind === "text") return p.text;
          const s = result!.spans[p.idx];
          const c = choices[p.idx];
          return c >= 0 ? s.suggestions[c].replacement : s.text;
        })
        .join(""),
    [pieces, choices, result]
  );

  if (state === "loading") return <FisherLoading text={t("p.analyzing")} compact />;

  if (state === "done" && result) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <p className="rounded-full bg-coral/10 px-4 py-1.5 text-sm font-bold text-coral-dark">
            🪸 {result.spans.length} {t("p.found")}
          </p>
          <button onClick={() => setState("input")} className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-sea-700 shadow ring-1 ring-sea-200">
            ✏️ {t("p.edit")}
          </button>
        </div>

        <section className="water-card rounded-[2rem] p-6">
          <h3 className="mb-3 font-black text-sea-800">📜 {t("p.original")}</h3>
          {result.spans.length === 0 && <p className="mb-3 text-sm text-sea-700">{t("p.noSpan")}</p>}
          <div className="font-han whitespace-pre-wrap rounded-2xl bg-ivory p-5 text-lg leading-[2.4] text-sea-900 ring-1 ring-amber-100">
            {pieces.map((p, k) =>
              p.kind === "text" ? (
                <span key={k}>{p.text}</span>
              ) : (
                <SpanMark key={k} span={result.spans[p.idx]} choice={choices[p.idx]} onChoose={(c) => setChoices((cs) => cs.map((x, i) => (i === p.idx ? c : x)))} />
              )
            )}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-50 via-white to-sea-50 p-6 shadow-lg ring-2 ring-emerald-200">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="font-black text-emerald-800">✨ {t("p.improved")}</h3>
            <button onClick={async () => { if (await copyText(improvedText)) toast(t("toast.copied")); }} className="ml-auto rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-sea-700 shadow ring-1 ring-sea-200">
              📋 {t("f.copy")}
            </button>
          </div>
          <div className="font-han whitespace-pre-wrap rounded-2xl bg-white/90 p-5 text-lg leading-[2.4] text-sea-900">
            {pieces.map((p, k) => {
              if (p.kind === "text") return <span key={k}>{p.text}</span>;
              const s = result.spans[p.idx];
              const c = choices[p.idx];
              return c >= 0 ? (
                <mark key={k} className="rounded bg-emerald-100 px-0.5 font-bold text-emerald-800">{s.suggestions[c].replacement}</mark>
              ) : (
                <span key={k}>{s.text}</span>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <section className="water-card rounded-[2rem] p-6">
      <h3 className="mb-3 text-xl font-black text-sea-800">📝 {t("p.essayTitle")}</h3>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        placeholder={t("p.essayPh")}
        className={`font-han w-full resize-y rounded-2xl border-2 bg-white p-4 text-lg leading-relaxed text-sea-900 outline-none focus:ring-4 ${tooLong ? "border-red-400 focus:ring-red-100" : "border-sea-200 focus:border-sea-500 focus:ring-sea-200/60"}`}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className={`text-sm font-semibold ${tooLong ? "text-red-600" : "text-sea-700"}`}>
          {n} / {ESSAY_LIMIT} 字 {tooLong && `— ${t("p.tooLong")}`}
        </span>
        <button
          onClick={run}
          disabled={!text.trim() || tooLong}
          className="wave-hover ml-auto rounded-full bg-gradient-to-r from-sea-600 via-sea-500 to-cyan-400 px-7 py-3.5 font-black text-white shadow-lg disabled:opacity-50"
        >
          🌊 {t("p.analyze")}
        </button>
      </div>
    </section>
  );
}

/* ---------------------------- Trang ---------------------------- */
function PolishInner() {
  const { t } = useLang();
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("mode");
  const mode: Mode | null = raw === "expr" || raw === "essay" ? raw : null;
  const go = (m: Mode | null) => router.push(m ? `/polish?mode=${m}` : "/polish");

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [mode]);

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-b from-sea-500 via-sea-400 to-sea-100 pb-16 pt-10 text-center text-white">
        <Bubbles count={12} />
        <Fish className="animate-float absolute left-[7%] top-[55%] hidden h-10 w-16 sm:block" />
        <Starfish className="absolute right-[8%] top-[20%] hidden h-12 w-12 animate-spin-slow sm:block" />
        <div className="relative mx-auto max-w-3xl px-4">
          <p className="font-han text-5xl font-black tracking-[0.2em] drop-shadow-lg sm:text-6xl">笔尖生辉</p>
          <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">{t("p.title")}</h1>
          <p className="mx-auto mt-2 max-w-xl text-white/90">{t("p.sub")}</p>
        </div>
        <WaveStrip className="bottom-0" fill="#e0f7fa" height={40} duration={16} />
      </section>

      <div className="mx-auto max-w-5xl px-4 pb-28 pt-6">
        {mode === null ? (
          <div className="grid gap-6 md:grid-cols-2">
            <CoralCard tone="sea" sub="升华表达" title={t("p.expr")} desc={t("p.exprDesc")} onClick={() => go("expr")} />
            <CoralCard tone="coral" sub="润色文字" title={t("p.essay")} desc={t("p.essayDesc")} onClick={() => go("essay")} />
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <button onClick={() => go(null)} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-sea-700 shadow ring-1 ring-sea-200">
                {t("p.back")}
              </button>
              <h2 className="flex items-center gap-2 text-2xl font-black text-sea-800">
                <Dolphin className="h-9 w-12" />
                <span className="font-han">{mode === "expr" ? "升华表达" : "润色文字"}</span> · {mode === "expr" ? t("p.expr") : t("p.essay")}
              </h2>
            </div>
            {mode === "expr" ? <ExprView /> : <EssayView />}
          </>
        )}
      </div>
    </div>
  );
}

export default function PolishPage() {
  return (
    <Suspense fallback={<div className="skeleton m-8 h-40 rounded-3xl" />}>
      <PolishInner />
    </Suspense>
  );
}
