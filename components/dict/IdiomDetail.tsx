"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import { api, copyText, lsGet, lsSet, speak } from "@/lib/client";
import { hskLabel, splitList, splitPipe, type CharInfo, type Idiom } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Dolphin, Shell, Starfish } from "../Decor";
import CharPanel from "./CharPanel";

interface Example {
  zh: string;
  py: string;
  vi: string;
}
interface Detail {
  idiom: Idiom;
  chars: CharInfo[];
  hanviet: string;
  saved: boolean;
  links: Record<string, string>;
  examples: Example[];
}
interface Enriched {
  meaning_vn?: string;
  meaning_cn?: string;
  story_vn?: string;
  story_cn?: string;
  examples?: { hanzi: string; vi: string; py?: string }[];
  synonyms?: string[];
  antonyms?: string[];
  confusables?: string;
}

const SECTIONS = [
  { id: "overview", key: "sec.overview", icon: "🐚" },
  { id: "story", key: "sec.story", icon: "📜" },
  { id: "sentence", key: "sec.sentence", icon: "💬" },
  { id: "compound", key: "sec.compound", icon: "🧩" },
  { id: "feedback", key: "sec.feedback", icon: "🦀" },
] as const;

function Highlight({ text, word }: { text: string; word: string }) {
  if (!word || !text.includes(word)) return <>{text}</>;
  const parts = text.split(word);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && <mark className="rounded bg-red-50 px-0.5 font-bold text-red-600">{word}</mark>}
        </span>
      ))}
    </>
  );
}

function Card({ id, title, icon, children, tone = "default", defaultOpen = true, ai = false }: { id?: string; title: string; icon: ReactNode; children: ReactNode; tone?: "default" | "yellow"; defaultOpen?: boolean; ai?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section id={id} className={`scroll-mt-28 overflow-hidden rounded-3xl ${tone === "yellow" ? "bg-amber-50 ring-2 ring-amber-200" : "water-card"}`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-5 py-4 text-left">
        <span className="grid h-8 w-8 place-items-center">{icon}</span>
        <h3 className={`flex-1 font-black ${tone === "yellow" ? "text-amber-800" : "text-sea-800"}`}>{title}</h3>
        {ai && <span className="ai-badge rounded-full px-2 py-0.5 text-[10px] font-bold">✨ AI</span>}
        <span className={`text-sea-600 transition ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {open && <div className="animate-pop px-5 pb-5">{children}</div>}
    </section>
  );
}

function downloadCardPng(i: Idiom, hanviet: string, meaning: string) {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 560;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 900, 560);
  grd.addColorStop(0, "#e0f7fa");
  grd.addColorStop(1, "#b2ebf2");
  g.fillStyle = grd;
  g.fillRect(0, 0, 900, 560);
  g.fillStyle = "rgba(255,255,255,.75)";
  g.beginPath();
  g.roundRect(40, 40, 820, 480, 36);
  g.fill();
  g.textAlign = "center";
  g.fillStyle = "#ff7043";
  g.font = "900 110px 'Noto Serif SC', serif";
  g.fillText(i.hanzi, 450, 200);
  g.fillStyle = "#0277bd";
  g.font = "600 34px 'Be Vietnam Pro', sans-serif";
  g.fillText(i.pinyin, 450, 260);
  g.fillStyle = "#8d6e63";
  g.font = "600 24px 'Be Vietnam Pro', sans-serif";
  if (hanviet) g.fillText(`Hán Việt: ${hanviet}`, 450, 300);
  g.fillStyle = "#0b3d66";
  g.font = "400 24px 'Be Vietnam Pro', sans-serif";
  const words = meaning.split(" ");
  let line = "";
  let y = 360;
  for (const w of words) {
    if (g.measureText(line + w).width > 720) {
      g.fillText(line, 450, y);
      line = "";
      y += 34;
      if (y > 470) break;
    }
    line += w + " ";
  }
  if (y <= 470) g.fillText(line, 450, y);
  g.fillStyle = "#0288d1";
  g.font = "700 20px 'Noto Serif SC', serif";
  g.fillText("成语之洋 · “成”风破浪，“语”你前行", 450, 505);
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = `${i.hanzi}.png`;
  a.click();
}

export default function IdiomDetail({ id, onNavigate }: { id: string; onNavigate: (hanzi: string, id?: string) => void }) {
  const { t } = useLang();
  const { toast, setChatIdiom, openChat } = useApp();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState<Enriched>({});
  const [enriching, setEnriching] = useState(false);
  const [active, setActive] = useState("overview");
  const [storyLang, setStoryLang] = useState<"vn" | "cn">("vn");
  const [fb, setFb] = useState("");

  useEffect(() => {
    let off = false;
    setD(null);
    setErr(null);
    setExtra({});
    api<Detail>(`/api/idiom/${encodeURIComponent(id)}`)
      .then((r) => {
        if (off) return;
        setD(r);
        setSaved(r.saved);
        setChatIdiom({ id: String(r.idiom.id), hanzi: r.idiom.hanzi });
        const i = r.idiom;
        const missing = !i.meaning_vn || !r.examples.some((e) => e.vi) || !i.story_vn || !i.synonyms || !i.confusables;
        if (!missing) return;
        const cacheKey = `chengyu:enrich:${i.id}`;
        const cached = lsGet<Enriched | null>(cacheKey, null);
        if (cached) return setExtra(cached);
        setEnriching(true);
        api<{ data: Enriched }>("/api/enrich", { json: { id: i.id } })
          .then((e) => {
            if (off) return;
            setExtra(e.data || {});
            if (e.data && Object.keys(e.data).length) lsSet(cacheKey, e.data);
          })
          .catch(() => {})
          .finally(() => !off && setEnriching(false));
      })
      .catch((e) => !off && setErr((e as Error).message));
    return () => {
      off = true;
    };
  }, [id, setChatIdiom]);

  useEffect(() => () => setChatIdiom(null), [setChatIdiom]);

  // Đánh dấu mục đang xem ở menu trái
  useEffect(() => {
    if (!d) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-120px 0px -55% 0px" }
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [d]);

  const meanings = useMemo(() => {
    const m: Record<string, string> = {};
    for (const part of splitPipe(d?.idiom.char_breakdown)) {
      const mm = part.match(/^(\S)\s*[（(]\s*(.+?)\s*[)）]$/);
      if (mm) m[mm[1]] = mm[2];
    }
    return m;
  }, [d]);

  if (err) return <p className="rounded-3xl bg-red-50 p-6 text-center text-red-600">🦀 {err}</p>;
  if (!d)
    return (
      <div className="grid gap-5 lg:grid-cols-[190px_1fr_320px]">
        <div className="skeleton hidden h-64 rounded-3xl lg:block" />
        <div className="space-y-4">
          <div className="skeleton h-56 rounded-3xl" />
          <div className="skeleton h-40 rounded-3xl" />
        </div>
        <div className="skeleton h-96 rounded-3xl" />
      </div>
    );

  const i = d.idiom;
  const meaningVn = i.meaning_vn || extra.meaning_vn || "";
  const meaningCn = i.meaning_cn || extra.meaning_cn || "";
  const examples: Example[] = d.examples.some((e) => e.vi)
    ? d.examples
    : extra.examples?.length
      ? extra.examples.map((e) => ({ zh: e.hanzi, py: e.py || "", vi: e.vi }))
      : d.examples;
  const exAi = !d.examples.some((e) => e.vi) && !!extra.examples?.length;
  const storyVn = i.story_vn || extra.story_vn || "";
  const storyCn = i.story_cn || extra.story_cn || "";
  const syn = i.synonyms ? splitList(i.synonyms) : extra.synonyms || [];
  const ant = i.antonyms ? splitList(i.antonyms) : extra.antonyms || [];
  const confuse = i.confusables || extra.confusables || "";
  const hsk = hskLabel(i.hsk_level);

  const toggleSave = async () => {
    const next = !saved;
    setSaved(next);
    setSaving(true);
    try {
      await api("/api/save", { json: { idiomId: i.id, save: next } });
      toast(next ? t("toast.saved") : t("toast.unsaved"), next ? "success" : "info");
    } catch {
      setSaved(!next);
      toast(t("toast.error"), "error");
    } finally {
      setSaving(false);
    }
  };

  const sendFeedback = async () => {
    if (!fb.trim()) return;
    try {
      await api("/api/feedback", { json: { idiomId: i.id, content: fb } });
      setFb("");
      toast(t("toast.fbSent"));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const Tag = ({ w, tone }: { w: string; tone: "syn" | "ant" }) => (
    <button
      onClick={() => onNavigate(w, d.links[w])}
      className={`font-han wave-hover rounded-full px-3 py-1.5 text-base font-bold ring-1 ${tone === "syn" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-600 ring-red-200"}`}
    >
      {w}
    </button>
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[190px_minmax(0,1fr)_320px]">
      {/* CỘT TRÁI — menu neo */}
      <nav className="water-card sticky top-24 z-10 hidden rounded-3xl p-3 lg:block">
        <ul className="space-y-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${active === s.id ? "ocean-gradient text-white shadow" : "text-sea-800 hover:bg-white"}`}
              >
                <span>{s.icon}</span>
                {t(s.key)}
              </a>
            </li>
          ))}
        </ul>
        <Dolphin className="mx-auto mt-4 h-12 w-16 animate-float" />
      </nav>

      {/* CỘT GIỮA */}
      <div className="min-w-0 space-y-4">
        <section id="overview" className="glass relative scroll-mt-28 overflow-hidden rounded-[2rem] p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full bg-sea-200/50 blur-2xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-han text-5xl font-black tracking-[0.15em] text-coral drop-shadow-sm sm:text-6xl">{i.hanzi}</h1>
              <p className="mt-2 text-xl font-semibold text-sea-700">[{i.pinyin}]</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {hsk ? (
                  <span className="rounded-full bg-sea-700 px-3 py-1 font-bold text-white">{hsk}</span>
                ) : (
                  <span className="rounded-full bg-sea-100 px-3 py-1 font-semibold text-sea-700">HSK —</span>
                )}
                {d.hanviet && <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold capitalize text-amber-800">Hán Việt: {d.hanviet}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => speak(i.hanzi)} title="Phát âm" className="wave-hover grid h-11 w-11 place-items-center rounded-full bg-white text-xl shadow ring-1 ring-sea-200">🔊</button>
              <button onClick={toggleSave} disabled={saving} title={t("d.save")} className={`wave-hover grid h-11 w-11 place-items-center rounded-full text-xl shadow ring-1 ${saved ? "bg-coral text-white ring-coral" : "bg-white ring-sea-200"}`}>
                {saved ? "★" : "☆"}
              </button>
              <button onClick={() => openChat(`Giải thích giúp mình thành ngữ ${i.hanzi}: sắc thái và cách dùng`)} className="ai-badge wave-hover rounded-full px-3 py-2 text-xs font-bold shadow">✨ AI</button>
            </div>
          </div>
          <p className="relative mt-4 text-lg text-sea-900">{meaningVn || <span className="skeleton inline-block h-5 w-64 rounded" />}</p>
          <div className="relative mt-5 flex flex-wrap gap-2 border-t border-sea-200/70 pt-4">
            <button
              onClick={toggleSave}
              disabled={saving}
              className={`wave-hover rounded-full px-5 py-2.5 text-sm font-bold shadow-md ${saved ? "bg-white text-coral ring-2 ring-coral" : "bg-gradient-to-r from-coral to-coral-dark text-white"}`}
            >
              {saved ? `✓ ${t("d.saved")}` : `🐚 ${t("d.save")}`}
            </button>
            <button onClick={async () => { if (await copyText(i.hanzi)) toast(t("toast.copied")); }} className="wave-hover rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-sea-700 shadow ring-1 ring-sea-200">
              📋 {t("d.copy")}
            </button>
            <button onClick={() => downloadCardPng(i, d.hanviet, meaningVn)} className="wave-hover rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-sea-700 shadow ring-1 ring-sea-200">
              ⬇️ {t("d.download")}
            </button>
            <button onClick={() => openChat()} className="wave-hover rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-ai shadow ring-1 ring-fuchsia-200">
              🐙 {t("d.askAi")}
            </button>
          </div>
          {enriching && (
            <p className="relative mt-3 flex items-center gap-2 text-xs font-semibold text-ai">
              <span className="typing-dot inline-block h-2 w-2 rounded-full bg-ai" /> {t("d.aiFill")}
            </p>
          )}
        </section>

        <Card title={t("d.meaning")} icon={<Shell className="h-7 w-7" />} ai={!i.meaning_vn && !!extra.meaning_vn}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-sea-600">🇻🇳 {t("d.vn")}</p>
              <p className="text-sea-900">{meaningVn || "—"}</p>
            </div>
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-sea-600">🇨🇳 {t("d.cn")}</p>
              <p className="font-han text-sea-900">{meaningCn || "—"}</p>
            </div>
          </div>
          {i.origin && (
            <p className="mt-3 text-sm text-sea-800">
              <span className="font-bold">📍 {t("d.origin")}:</span> <span className="font-han">{i.origin}</span>
            </p>
          )}
        </Card>

        <div id="sentence" className="scroll-mt-28">
          <Card title={t("sec.sentence")} icon={<span className="text-2xl">💬</span>} ai={exAi}>
            {examples.length ? (
              <ol className="space-y-3">
                {examples.map((e, k) => (
                  <li key={k} className="rounded-2xl bg-white/85 p-4 ring-1 ring-sea-100">
                    <div className="flex items-start gap-2">
                      <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sea-600 text-xs font-bold text-white">{k + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-han text-lg leading-relaxed text-sea-900">
                          <Highlight text={e.zh} word={i.hanzi} />
                        </p>
                        {e.py && <p className="mt-1 text-sm text-sea-600">{e.py}</p>}
                        {e.vi && <p className="mt-1 text-sm italic text-sea-800/80">→ {e.vi}</p>}
                      </div>
                      <button onClick={() => speak(e.zh.split(" — ")[0])} className="shrink-0 rounded-full p-1.5 hover:bg-sea-100" aria-label="Nghe câu">🔊</button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : enriching ? (
              <div className="skeleton h-24 rounded-2xl" />
            ) : (
              <p className="text-sm text-sea-700">—</p>
            )}
          </Card>
        </div>

        <div id="story" className="scroll-mt-28">
          <Card title={t("sec.story")} icon={<span className="text-2xl">📜</span>} ai={!i.story_vn && !!extra.story_vn}>
            {storyVn || storyCn ? (
              <>
                <div className="mb-3 inline-flex rounded-full bg-sea-100 p-1 text-xs font-bold">
                  {(["vn", "cn"] as const).map((l) => (
                    <button key={l} onClick={() => setStoryLang(l)} className={`rounded-full px-3 py-1 ${storyLang === l ? "bg-white text-coral shadow" : "text-sea-700"}`}>
                      {l === "vn" ? "Tiếng Việt" : "中文"}
                    </button>
                  ))}
                </div>
                <div className="relative rounded-2xl bg-gradient-to-br from-amber-50 to-white p-5 leading-8 text-sea-900 ring-1 ring-amber-100">
                  <span className="absolute -left-2 -top-3 text-4xl">📖</span>
                  <p className={storyLang === "cn" ? "font-han" : ""}>{(storyLang === "vn" ? storyVn : storyCn) || storyVn || storyCn}</p>
                </div>
              </>
            ) : enriching ? (
              <div className="skeleton h-24 rounded-2xl" />
            ) : (
              <p className="text-sm text-sea-700">{t("d.noStory")}</p>
            )}
          </Card>
        </div>

        <div id="compound" className="scroll-mt-28 space-y-4">
          <Card title={`${t("d.syn")} / ${t("d.ant")}`} icon={<Starfish className="h-7 w-7" />} ai={(!i.synonyms && !!extra.synonyms?.length) || (!i.antonyms && !!extra.antonyms?.length)}>
            <div className="grid grid-cols-2">
              <div className="pr-4">
                <p className="mb-3 text-center text-sm font-black text-emerald-700">近义词 · Đồng nghĩa</p>
                <div className="flex flex-col items-center gap-2">
                  {syn.length ? syn.map((w) => <Tag key={w} w={w} tone="syn" />) : <span className="text-sm text-sea-700/60">—</span>}
                </div>
              </div>
              <div className="border-l-2 border-dashed border-sea-300 pl-4">
                <p className="mb-3 text-center text-sm font-black text-red-600">反义词 · Trái nghĩa</p>
                <div className="flex flex-col items-center gap-2">
                  {ant.length ? ant.map((w) => <Tag key={w} w={w} tone="ant" />) : <span className="text-sm text-sea-700/60">—</span>}
                </div>
              </div>
            </div>
            {i.char_breakdown && (
              <div className="mt-5 rounded-2xl bg-white/80 p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-sea-600">🧩 {t("d.breakdown")}</p>
                <div className="flex flex-wrap gap-2">
                  {splitPipe(i.char_breakdown).map((p, k) => (
                    <span key={k} className="font-han rounded-xl bg-sea-50 px-3 py-1.5 text-sea-900 ring-1 ring-sea-200">{p}</span>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {confuse && (
            <Card title={`⚠️ ${t("d.confuse")}`} icon={<span className="text-2xl">💡</span>} tone="yellow" ai={!i.confusables}>
              <ul className="space-y-2">
                {splitPipe(confuse).flatMap((c) => c.split(/;|；/)).filter(Boolean).map((c, k) => (
                  <li key={k} className="flex gap-2 text-amber-900">
                    <span>🟡</span>
                    <span>
                      <Highlight text={c.trim()} word={i.hanzi} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {enriching && <p className="text-center text-xs text-ai">✨ {t("d.aiNote")}</p>}
        </div>

        <section id="feedback" className="water-card scroll-mt-28 rounded-3xl p-5">
          <h3 className="mb-3 flex items-center gap-2 font-black text-sea-800">🦀 {t("sec.feedback")}</h3>
          <textarea value={fb} onChange={(e) => setFb(e.target.value)} rows={3} placeholder={t("d.fbPh")} className="w-full rounded-2xl border border-sea-200 bg-white p-3 text-sm outline-none focus:border-sea-500 focus:ring-2 focus:ring-sea-200" />
          <button onClick={sendFeedback} disabled={!fb.trim()} className="mt-2 rounded-full bg-sea-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-40">
            {t("d.fbSend")}
          </button>
        </section>
      </div>

      {/* CỘT PHẢI */}
      <div className="lg:sticky lg:top-24">
        <CharPanel chars={d.chars} meanings={meanings} />
      </div>
    </div>
  );
}
