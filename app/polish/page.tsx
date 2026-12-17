"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { api, copyText, speak } from "@/lib/client";
import { hskLabel } from "@/lib/types";
import { countHan, ESSAY_LIMIT, type EssaySpan, type ExprItem } from "@/lib/polish";
import { useApp } from "@/components/AppProvider";
import { Bubbles, Shell } from "@/components/Decor";
import { RealFish } from "@/components/ocean/SeaLife";
import FisherLoading from "@/components/polish/FisherLoading";
import CryingFisher from "@/components/polish/CryingFisher";

import { Icon, Sprite } from "@/components/pixel/Pixel";
import SaveToDeck from "@/components/SaveToDeck";
type Mode = "expr" | "essay";
const minWait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------- Thẻ san hô (trang chọn) ---------------------------- */
function CoralCard({ title, desc, onClick, tone }: { title: string; desc: string; onClick: () => void; tone: "sea" | "coral" }) {
  return (
    <button
      onClick={onClick}
      className={`nb-press group relative flex min-h-64 flex-col items-center justify-center overflow-hidden rounded-sm border-4 border-black p-8 text-center text-ink shadow-[6px_6px_0_#000] ${
        tone === "sea" ? "bg-primary" : "bg-buoy"
      }`}
    >
      <Bubbles count={9} />
      {/* san hô pixel trang trí */}
      <Sprite name={tone === "sea" ? "coralPurple" : "coralOrange"} className="absolute -bottom-1 -right-1 h-28 w-24" />
      <div className="relative">
        <p className="font-display text-3xl font-bold sm:text-4xl">{title}</p>
        <p className="mx-auto mt-3 max-w-xs text-sm font-semibold text-ink/85">{desc}</p>
        <span className="mt-5 inline-grid h-11 min-w-16 place-items-center rounded-sm border-3 border-black bg-white px-5 text-ink shadow-[3px_3px_0_#000] group-hover:bg-coral">
          <Icon n="arrowLeft" className="h-5 w-5 rotate-180" />
        </span>
      </div>
    </button>
  );
}

/* ---------------------------- 1.1 Làm giàu diễn đạt ---------------------------- */
function ExprCard({ it }: { it: ExprItem }) {
  const { t, lang } = useLang();
  const { toast } = useApp();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const save = async () => {
    if (busy) return;
    setPicker(true); // chọn bộ thẻ để lưu
  };
  const hsk = hskLabel(it.hsk_level);
  return (
    <article className="water-card animate-pop relative flex flex-col overflow-hidden rounded-sm p-6">
      <Bubbles count={4} className="opacity-50" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <h3 className="font-han text-5xl font-bold tracking-[0.06em] text-[#C2410C]">{it.hanzi}</h3>
          <p className="mt-1 text-lg font-semibold text-sea-700">{it.pinyin}</p>
          <div className="mt-1 flex flex-wrap gap-2 text-xs">
            {it.hanviet && lang !== "zh" && <span className="rounded-sm bg-amber-100 px-2.5 py-0.5 font-semibold capitalize text-amber-800 border-2 border-black">{t("c.hanviet")}: {it.hanviet}</span>}
            {hsk && <span className="rounded-sm bg-sea-100 px-2.5 py-0.5 font-bold text-sea-700 border-2 border-black">{hsk}</span>}
          </div>
        </div>
        <button onClick={() => speak(it.hanzi)} className="nb-press rounded-sm bg-white p-2.5 text-lg shadow border-2 border-black" aria-label="Nghe"><Icon n="volume" /></button>
      </div>
      {lang !== "zh" && <p className="relative mt-3 text-sea-900">{it.meaning_vn || "—"}</p>}
      {it.cn_explain && (
        <p className="relative mt-2 rounded-sm bg-white p-3 text-sm text-sea-900 border-3 border-black">
          <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-[0.06em] text-deep">{t("p.cnExplain")}</span>
          <span className="font-han">{it.cn_explain}</span>
        </p>
      )}
      <div className="relative mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-sm bg-emerald-50 p-3 text-sm text-emerald-900 border-3 border-black">
          <p className="mb-1 font-bold text-emerald-700"><Icon n="check" /> {t("p.good")}</p>
          <p>{it.context_good || "—"}</p>
        </div>
        <div className="rounded-sm bg-red-50 p-3 text-sm text-red-900 border-3 border-black">
          <p className="mb-1 font-bold text-red-700"><Icon n="warning" /> {t("p.bad")}</p>
          <p>{it.context_bad || "—"}</p>
        </div>
      </div>
      <button
        onClick={save}
        disabled={busy}
        className={`nb-press relative mt-4 min-h-11 self-start rounded-sm border-2 border-black px-5 py-2.5 text-sm font-black shadow-[3px_3px_0_#000] ${saved ? "bg-white text-[#C2410C]" : "bg-coral text-ink"}`}
      >
        {saved ? <><Icon n="check" /> {t("d.saved")}</> : <><Icon n="shell" /> {t("d.save")}</>}
      </button>
      {picker && <SaveToDeck idiomId={String(it.id)} hanzi={it.hanzi} onClose={() => setPicker(false)} onSavedChange={setSaved} />}
    </article>
  );
}

function ExprView() {
  const { t, lang } = useLang();
  const { toast } = useApp();
  const [q, setQ] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [items, setItems] = useState<ExprItem[]>([]);

  const run = async () => {
    const query = q.trim();
    if (!query || state === "loading") return;
    setState("loading");
    try {
      const [r] = await Promise.all([api<{ items: ExprItem[] }>("/api/polish/expression", { json: { q: query, lang } }), minWait(1200)]);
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
        className="flex items-center gap-2 rounded-sm border-2 border-black bg-white p-2 pl-5 shadow-nb focus-within:border-sea-500 focus-within:border-primary"
      >
        <Shell className="h-8 w-8 shrink-0" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("p.exprPh")}
          maxLength={200}
          className="min-w-0 flex-1 bg-transparent py-3 text-base text-sea-900 outline-none placeholder:text-deep sm:text-lg"
          aria-label={t("p.expr")}
        />
        <button disabled={!q.trim() || state === "loading"} className="nb-press shrink-0 rounded-sm bg-coral px-5 py-3 font-bold text-ink shadow disabled:opacity-50 sm:px-7 border-2 border-black">
          <Icon n="rod" /> {t("p.find")}
        </button>
      </form>

      {state === "loading" && <FisherLoading text={t("p.fishing")} />}

      {state === "done" && items.length === 0 && (
        <div className="glass animate-pop flex flex-col items-center rounded-sm p-8 text-center">
          <CryingFisher className="h-56 w-56" />
          <p className="mt-2 text-lg font-black text-sea-800">{t("p.empty")}</p>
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
  const { t, lang } = useLang();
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
        <span className="glass animate-pop absolute left-1/2 top-full z-30 mt-1 block w-72 -translate-x-1/2 rounded-sm p-2 text-left font-sans text-sm leading-normal shadow-2xl">
          {span.suggestions.map((s, k) => (
            <button
              key={s.hanzi}
              type="button"
              onClick={() => { onChoose(k); setOpen(false); }}
              className={`block w-full rounded-sm px-3 py-2 text-left transition ${choice === k ? "bg-emerald-100" : "hover:bg-sea-100"}`}
            >
              <span className="flex items-center gap-2">
                <span className="font-han text-lg font-bold text-[#C2410C]">{s.hanzi}</span>
                <span className="text-xs font-semibold text-deep">{s.pinyin}</span>
                {choice === k && <span className="ml-auto text-emerald-700"><Icon n="check" /></span>}
              </span>
              {lang !== "zh" && <span className="block text-xs text-sea-800">{s.meaning_vn}</span>}
              {s.replacement !== s.hanzi && <span className="font-han mt-0.5 block text-xs text-deep">→ {s.replacement}</span>}
            </button>
          ))}
          <button type="button" onClick={() => { onChoose(-1); setOpen(false); }} className={`mt-1 block w-full rounded-sm px-3 py-1.5 text-left text-xs font-semibold ${choice === -1 ? "bg-sea-100 text-sea-800" : "text-deep hover:bg-sea-50"}`}>
            <Icon n="repeat" /> {t("p.keep")}
          </button>
        </span>
      )}
    </span>
  );
}

function EssayView() {
  const { t, lang } = useLang();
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
      const [r] = await Promise.all([api<{ text: string; spans: EssaySpan[] }>("/api/polish/essay", { json: { text, lang } }), minWait(1000)]);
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
          <p className="rounded-sm bg-coral/10 px-4 py-1.5 text-sm font-bold text-[#C2410C] border-2 border-black">
            <Icon n="coral" /> {result.spans.length} {t("p.found")}
          </p>
          <button onClick={() => setState("input")} className="nb-press rounded-sm bg-white px-4 py-1.5 text-sm font-semibold text-sea-700 shadow border-2 border-black">
            <Icon n="pencil" /> {t("p.edit")}
          </button>
        </div>

        <section className="water-card rounded-sm p-6">
          <h3 className="mb-3 font-bold text-sea-800"><Icon n="script" /> {t("p.original")}</h3>
          {result.spans.length === 0 && <p className="mb-3 text-sm text-sea-700">{t("p.noSpan")}</p>}
          <div className="font-han whitespace-pre-wrap rounded-sm bg-ivory p-5 text-lg leading-[2.4] text-sea-900 border-3 border-black">
            {pieces.map((p, k) =>
              p.kind === "text" ? (
                <span key={k}>{p.text}</span>
              ) : (
                <SpanMark key={k} span={result.spans[p.idx]} choice={choices[p.idx]} onChoose={(c) => setChoices((cs) => cs.map((x, i) => (i === p.idx ? c : x)))} />
              )
            )}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-sm bg-emerald-50 p-6 shadow-lg border-2 border-black">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-emerald-800"><Icon n="sparkles" /> {t("p.improved")}</h3>
            <button onClick={async () => { if (await copyText(improvedText)) toast(t("toast.copied")); }} className="nb-press ml-auto rounded-sm bg-white px-4 py-1.5 text-sm font-semibold text-sea-700 shadow border-2 border-black">
              <Icon n="copy" /> {t("f.copy")}
            </button>
          </div>
          <div className="font-han whitespace-pre-wrap rounded-sm bg-white p-5 text-lg leading-[2.4] text-sea-900 border-3 border-black">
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
    <section className="water-card rounded-sm p-6">
      <h3 className="mb-3 text-xl font-bold text-sea-800"><Icon n="notes" /> {t("p.essayTitle")}</h3>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        placeholder={t("p.essayPh")}
        className={`font-han w-full resize-y rounded-sm border-3 bg-white p-4 text-lg leading-relaxed text-ink shadow-[4px_4px_0_#000] outline-none ${tooLong ? "border-reef focus:border-reef" : "border-black focus:border-primary"}`}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className={`text-sm font-semibold ${tooLong ? "text-red-700" : "text-sea-700"}`}>
          {n} / {ESSAY_LIMIT} 字 {tooLong && `— ${t("p.tooLong")}`}
        </span>
        <button
          onClick={run}
          disabled={!text.trim() || tooLong}
          className="nb-press ml-auto rounded-sm bg-sea-600 px-7 py-3.5 font-black text-ink shadow-lg disabled:opacity-50 border-2 border-black"
        >
          <Icon n="waves" /> {t("p.analyze")}
        </button>
      </div>
    </section>
  );
}

/* ---------------------------- Trang ---------------------------- */
function PolishInner() {
  const { t, lang } = useLang();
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
      <section className="relative px-4 pb-6 pt-10 text-center">
        <div className="content-plate mx-auto max-w-3xl sm:px-8">
          <h1 className={`leading-tight text-ink ${lang === "zh" ? "font-han text-4xl font-bold tracking-[0.06em] sm:text-5xl" : "font-display text-4xl font-black sm:text-5xl"}`}>{t("p.title")}</h1>
          <p className="mx-auto mt-2 max-w-xl text-base font-medium leading-relaxed text-ink/85">{t("p.sub")}</p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 pb-28 pt-6">
        {mode === null ? (
          <div className="grid gap-6 md:grid-cols-2">
            <CoralCard tone="sea" title={t("p.expr")} desc={t("p.exprDesc")} onClick={() => go("expr")} />
            <CoralCard tone="coral" title={t("p.essay")} desc={t("p.essayDesc")} onClick={() => go("essay")} />
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <button onClick={() => go(null)} className="nb-press rounded-sm bg-white px-4 py-2 text-sm font-semibold text-sea-700 shadow border-2 border-black">
                {t("p.back")}
              </button>
              <h2 className="on-sea inline-flex items-center gap-2 text-2xl font-black">
                <RealFish className="h-8 w-16" />
                {mode === "expr" ? t("p.expr") : t("p.essay")}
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
    <Suspense fallback={<div className="skeleton m-8 h-40 rounded-sm" />}>
      <PolishInner />
    </Suspense>
  );
}
