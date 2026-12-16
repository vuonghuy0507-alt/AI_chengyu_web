"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import { api, copyText, speak } from "@/lib/client";
import { hskLabel, parseBreakdown, splitList, splitPipe, type CharInfo, type Idiom } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Shell, Starfish } from "../Decor";
import CharPanel from "./CharPanel";
import { pinyin } from "pinyin-pro";

import { Icon, type IconName } from "@/components/pixel/Pixel";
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
/** Các cột AI vừa bổ sung (đã được ghi vào DB nếu máy chủ có quyền) */
interface Enriched {
  meaning_vn?: string;
  meaning_cn?: string;
  char_breakdown?: string;
  origin?: string;
  story_vn?: string;
  story_cn?: string;
  examples?: { hanzi: string; vi: string; py?: string }[];
  synonyms?: string[];
  antonyms?: string[];
  confusables?: string;
}

const SECTIONS = [
  { id: "overview", key: "sec.overview", icon: "shell" as IconName },
  { id: "sentence", key: "sec.sentence", icon: "chat" as IconName },
  { id: "story", key: "sec.story", icon: "script" as IconName },
  { id: "compound", key: "sec.compound", icon: "blocks" as IconName },
  { id: "feedback", key: "sec.feedback", icon: "mail" as IconName },
] as const;

function Highlight({ text, word }: { text: string; word: string }) {
  if (!word || !text.includes(word)) return <>{text}</>;
  const parts = text.split(word);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && <mark className="rounded bg-amber-100 px-0.5 font-bold text-amber-700">{word}</mark>}
        </span>
      ))}
    </>
  );
}

function Card({ id, title, icon, children, tone = "default", ai = false }: { id?: string; title: string; icon: ReactNode; children: ReactNode; tone?: "default" | "yellow"; ai?: boolean }) {
  const [open, setOpen] = useState(true);
  const { t } = useLang();
  return (
    <section id={id} className={`scroll-mt-28 overflow-hidden rounded-sm ${tone === "yellow" ? "border-3 border-black bg-[#FFF0C2] shadow-[6px_6px_0_#000]" : "water-card"}`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-5 py-4 text-left">
        <span className="grid h-8 w-8 place-items-center">{icon}</span>
        <h3 className={`flex-1 font-black ${tone === "yellow" ? "text-amber-800" : "text-sea-800"}`}>{title}</h3>
        {ai && <span className="ai-badge rounded-sm px-2 py-0.5 text-[10px] font-bold"><Icon n="sparkles" /> {t("d.aiTag")}</span>}
        <span className={`text-deep transition ${open ? "rotate-180" : ""}`}>⌄</span>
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
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const { toast, setChatIdiom, openChat } = useApp();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState<Enriched>({});
  const [enriching, setEnriching] = useState(false);
  const [active, setActive] = useState("overview");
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
        // Lazy Enrichment: chỉ gọi AI khi còn cột trống (NULL)
        const fields = [i.meaning_cn, i.meaning_vn, i.char_breakdown, i.origin, i.story_cn, i.story_vn, i.example_hanzi, i.example_vi, i.synonyms, i.antonyms, i.confusables];
        if (!fields.some((f) => f === null || f === undefined)) return;
        setEnriching(true);
        api<{ data: Enriched }>("/api/enrich", { json: { id: i.id } })
          .then((e) => !off && setExtra(e.data || {}))
          .catch(() => {})
          .finally(() => !off && setEnriching(false));
      })
      .catch((e) => !off && setErr((e as Error).message));
    return () => {
      off = true;
    };
  }, [id, setChatIdiom]);

  useEffect(() => () => setChatIdiom(null), [setChatIdiom]);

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

  const breakdownText = d ? (d.idiom.char_breakdown ?? extra.char_breakdown ?? null) : null;
  const breakdown = useMemo(() => parseBreakdown(breakdownText), [breakdownText]);
  const meanings = useMemo(() => Object.fromEntries(breakdown.filter((b) => b.meaning).map((b) => [b.part, b.meaning])), [breakdown]);

  if (err) return <p className="rounded-sm bg-red-50 p-6 text-center text-red-700 border-3 border-black"><Icon n="warning" /> {err}</p>;
  if (!d)
    return (
      <div className="grid gap-5 lg:grid-cols-[190px_1fr_320px]">
        <div className="skeleton hidden h-64 rounded-sm lg:block" />
        <div className="space-y-4">
          <div className="skeleton h-56 rounded-sm" />
          <div className="skeleton h-40 rounded-sm" />
        </div>
        <div className="skeleton h-96 rounded-sm" />
      </div>
    );

  const i = d.idiom;
  const meaningVn = i.meaning_vn || extra.meaning_vn || "";
  const meaningCn = i.meaning_cn || extra.meaning_cn || "";
  const mainMeaning = zh ? meaningCn : meaningVn;
  const origin = i.origin || extra.origin || "";
  const examples: Example[] = d.examples.length
    ? d.examples
    : extra.examples?.length
      ? extra.examples.map((e) => ({ zh: e.hanzi, py: e.py || "", vi: e.vi }))
      : [];
  const exAi = !d.examples.length && !!extra.examples?.length;
  const story = zh ? i.story_cn || extra.story_cn || "" : i.story_vn || extra.story_vn || "";
  const storyAi = zh ? !i.story_cn && !!extra.story_cn : !i.story_vn && !!extra.story_vn;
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
      className={`font-han nb-press rounded-sm px-3 py-1.5 text-base font-bold ring-2 ${tone === "syn" ? "bg-emerald-50 text-emerald-700 ring-black" : "bg-red-50 text-red-700 ring-black"}`}
    >
      {w}
    </button>
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[190px_minmax(0,1fr)_320px]">
      {/* CỘT TRÁI — menu neo */}
      <nav className="water-card sticky top-24 z-10 hidden rounded-sm p-3 lg:block">
        <ul className="space-y-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={`flex items-center gap-2 rounded-sm px-3 py-2.5 text-sm font-semibold transition ${active === s.id ? "border-2 border-black bg-primary text-ink shadow-[3px_3px_0_#000]" : "border-2 border-transparent text-ink hover:border-black hover:bg-white"}`}
              >
                <Icon n={s.icon} />
                {t(s.key)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* CỘT GIỮA */}
      <div className="min-w-0 space-y-4">
        <section id="overview" className="glass relative scroll-mt-28 overflow-hidden rounded-sm p-6 sm:p-8">
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-han text-5xl font-black tracking-[0.15em] text-sea-900 drop-shadow-sm sm:text-6xl">{i.hanzi}</h1>
              <p className="mt-2 text-xl font-semibold text-sea-700">[{i.pinyin}]</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {hsk ? <span className="rounded-sm bg-sea-700 px-3 py-1 font-bold text-white border-2 border-black">{hsk}</span> : <span className="rounded-sm bg-sea-100 px-3 py-1 font-semibold text-sea-700 border-2 border-black">HSK —</span>}
                {d.hanviet && !zh && <span className="rounded-sm bg-amber-100 px-3 py-1 font-semibold capitalize text-amber-800 border-2 border-black">{t("c.hanviet")}: {d.hanviet}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => speak(i.hanzi)} title={t("d.listen")} className="nb-press grid h-11 w-11 place-items-center rounded-sm bg-white text-xl shadow"><Icon n="volume" /></button>
            </div>
          </div>
          <p className={`relative mt-4 text-lg text-sea-900 ${zh ? "font-han" : ""}`}>{mainMeaning || <span className="skeleton inline-block h-5 w-64 rounded" />}</p>

          {/* CHIẾT TỰ — ô chính đầu tiên, ngay dưới nghĩa và trên thanh công cụ */}
          <div className="relative mt-5 rounded-sm bg-amber-50 p-4 border-3 border-black">
            <p className="mb-2 flex items-center gap-2 text-sm font-black text-amber-800">
              <Icon n="blocks" /> {t("d.breakdown")}
              {!i.char_breakdown && extra.char_breakdown && <span className="ai-badge rounded-sm px-2 py-0.5 text-[10px] font-bold"><Icon n="sparkles" /> {t("d.aiTag")}</span>}
            </p>
            {breakdown.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {breakdown.map((b, k) => (
                  <div key={k} className="flex items-center gap-3 rounded-sm bg-white px-3 py-2 border-3 border-black">
                    <span className="font-han grid h-11 min-w-11 place-items-center rounded-sm bg-sea-700 px-2 text-xl font-black text-white border-2 border-black">{b.part}</span>
                    {/* char_breakdown chỉ có nghĩa tiếng Việt -> giao diện 中文 hiện pinyin từng chữ để không trộn ngôn ngữ */}
                    <span className="text-sea-900">{lang === "zh" ? pinyin(b.part) : b.meaning || "—"}</span>
                  </div>
                ))}
              </div>
            ) : enriching && breakdownText === null ? (
              <div className="skeleton h-12 rounded-sm" />
            ) : (
              <p className="text-sm text-sea-700">{t("d.noBreakdown")}</p>
            )}
          </div>

          {/* Thanh công cụ */}
          <div className="relative mt-5 flex flex-wrap gap-2 border-t border-black pt-4">
            <button
              onClick={toggleSave}
              disabled={saving}
              className={`nb-press min-h-11 rounded-sm border-2 border-black px-5 py-2.5 text-sm font-black shadow-[3px_3px_0_#000] ${saved ? "bg-white text-[#C2410C]" : "bg-coral text-ink"}`}
            >
              {saved ? <><Icon n="check" /> {t("d.saved")}</> : <><Icon n="shell" /> {t("d.save")}</>}
            </button>
            <button onClick={async () => { if (await copyText(i.hanzi)) toast(t("toast.copied")); }} className="nb-press rounded-sm bg-white px-4 py-2.5 text-sm font-semibold text-sea-700 shadow border-2 border-black">
              <Icon n="copy" /> {t("d.copy")}
            </button>
            <button onClick={() => downloadCardPng(i, zh ? "" : d.hanviet, mainMeaning)} className="nb-press rounded-sm bg-white px-4 py-2.5 text-sm font-semibold text-sea-700 shadow border-2 border-black">
              <Icon n="download" /> {t("d.download")}
            </button>
            <button onClick={() => openChat(`${t("d.askPrefill")} ${i.hanzi}`)} className="nb-press rounded-sm bg-white px-4 py-2.5 text-sm font-semibold text-sea-700 shadow border-2 border-black">
              <img src="/chatbot-avatar.jpg" alt="" className="inline-block h-[1.3em] w-[1.3em] border-2 border-black align-[-0.3em]" /> {t("d.askAi")}
            </button>
          </div>
          {enriching && (
            <p className="relative mt-3 flex items-center gap-2 text-xs font-semibold text-ai">
              <span className="typing-dot inline-block h-2 w-2 rounded-sm bg-ai" /> {t("d.aiFill")}
            </p>
          )}
        </section>

        <Card title={t("d.meaning")} icon={<Shell className="h-7 w-7" />} ai={zh ? !i.meaning_cn && !!extra.meaning_cn : !i.meaning_vn && !!extra.meaning_vn}>
          <div className="grid gap-3 sm:grid-cols-2">
            {zh ? (
              <div className="rounded-sm bg-white p-4 sm:col-span-2 border-3 border-black">
                <p className="font-han text-sea-900">{meaningCn || "—"}</p>
              </div>
            ) : (
              <>
                <div className="rounded-sm bg-white p-4 border-3 border-black">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-deep">{t("d.vn")}</p>
                  <p className="text-sea-900">{meaningVn || "—"}</p>
                </div>
                <div className="rounded-sm bg-white p-4 border-3 border-black">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-deep">{t("d.cn")}</p>
                  <p className="font-han text-sea-900">{meaningCn || "—"}</p>
                </div>
              </>
            )}
          </div>
          {origin && (
            <p className="mt-3 text-sm text-sea-800">
              <span className="font-bold"><Icon n="pin" /> {t("d.origin")}:</span> <span className="font-han">{origin}</span>
            </p>
          )}
        </Card>

        <div id="sentence" className="scroll-mt-28">
          <Card title={t("sec.sentence")} icon={<span className="text-2xl"><Icon n="chat" /></span>} ai={exAi}>
            {examples.length ? (
              <ol className="space-y-3">
                {examples.map((e, k) => (
                  <li key={k} className="rounded-sm bg-white p-4 border-3 border-black">
                    <div className="flex items-start gap-2">
                      <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-sm bg-sea-600 text-xs font-bold text-ink">{k + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-han text-lg leading-relaxed text-sea-900">
                          <Highlight text={e.zh} word={i.hanzi} />
                        </p>
                        {e.py && <p className="mt-1 text-sm text-deep">{e.py}</p>}
                        {/* UI tiếng Trung: không lặp bản dịch tiếng Việt */}
                        {e.vi && !zh && <p className="mt-1 text-sm italic text-ink/80">→ {e.vi}</p>}
                      </div>
                      <button onClick={() => speak(e.zh.split(" — ")[0])} className="shrink-0 rounded-sm p-1.5 hover:bg-sea-100" aria-label={t("d.listen")}><Icon n="volume" /></button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : enriching ? (
              <div className="skeleton h-24 rounded-sm" />
            ) : (
              <p className="text-sm text-sea-700">—</p>
            )}
          </Card>
        </div>

        <div id="story" className="scroll-mt-28">
          <Card title={t("sec.story")} icon={<span className="text-2xl"><Icon n="script" /></span>} ai={storyAi}>
            {story ? (
              <div className="relative rounded-sm bg-amber-50 p-5 leading-8 text-sea-900 border-3 border-black">
                <p className={zh ? "font-han" : ""}>{story}</p>
              </div>
            ) : enriching ? (
              <div className="skeleton h-24 rounded-sm" />
            ) : (
              <p className="text-sm text-sea-700">{t("d.noStory")}</p>
            )}
          </Card>
        </div>

        <div id="compound" className="scroll-mt-28 space-y-4">
          <Card title={t("sec.compound")} icon={<Starfish className="h-7 w-7" />} ai={(!i.synonyms && !!extra.synonyms?.length) || (!i.antonyms && !!extra.antonyms?.length)}>
            <div className="grid grid-cols-2">
              <div className="pr-4">
                <p className="mb-3 text-center text-sm font-black text-emerald-700">{t("d.syn")}</p>
                <div className="flex flex-col items-center gap-2">
                  {syn.length ? syn.map((w) => <Tag key={w} w={w} tone="syn" />) : <span className="text-sm text-deep">—</span>}
                </div>
              </div>
              <div className="border-l-2 border-dashed border-black pl-4">
                <p className="mb-3 text-center text-sm font-black text-red-700">{t("d.ant")}</p>
                <div className="flex flex-col items-center gap-2">
                  {ant.length ? ant.map((w) => <Tag key={w} w={w} tone="ant" />) : <span className="text-sm text-deep">—</span>}
                </div>
              </div>
            </div>
          </Card>

          {confuse && (
            <Card title={t("d.confuse")} icon={<span className="text-2xl"><Icon n="bulb" /></span>} tone="yellow" ai={!i.confusables}>
              <ul className="space-y-2">
                {splitPipe(confuse).flatMap((c) => c.split(/;|；/)).filter(Boolean).map((c, k) => (
                  <li key={k} className="flex gap-2 text-amber-900">
                    <span>•</span>
                    <span>
                      <Highlight text={c.trim()} word={i.hanzi} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <section id="feedback" className="water-card scroll-mt-28 rounded-sm p-5">
          <h3 className="mb-3 flex items-center gap-2 font-black text-sea-800"><Icon n="mail" /> {t("sec.feedback")}</h3>
          <textarea value={fb} onChange={(e) => setFb(e.target.value)} rows={3} placeholder={t("d.fbPh")} className="w-full rounded-sm border-2 border-black bg-white p-3 text-sm outline-none focus:border-sea-500 focus:border-primary focus:shadow-[3px_3px_0_#1E90FF]" />
          <button onClick={sendFeedback} disabled={!fb.trim()} className="nb-press shadow-[3px_3px_0_#000] mt-2 rounded-sm bg-sea-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-40 border-2 border-black">
            {t("d.fbSend")}
          </button>
        </section>
      </div>

      {/* CỘT PHẢI */}
      <div className="min-w-0 lg:sticky lg:top-24">
        <CharPanel chars={d.chars} meanings={meanings} />
      </div>
    </div>
  );
}
