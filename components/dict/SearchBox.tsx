"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { api } from "@/lib/client";
import { hskLabel, type IdiomLite } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Shell } from "../Decor";
import HandwritingPad from "./HandwritingPad";

import { Icon } from "@/components/pixel/Pixel";
import { prefetchIdiom, prefetchProps } from "./idiomCache";
interface Guess {
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
}

type SR = { onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; lang: string; interimResults: boolean; start: () => void; stop: () => void };

export default function SearchBox({
  initial = "",
  onPick,
  onSubmit,
  autoFocus = false,
  compact = false,
}: {
  initial?: string;
  onPick: (i: IdiomLite | Guess) => void;
  onSubmit?: (q: string) => void;
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const { t, lang } = useLang();
  const { toast, user } = useApp();
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<IdiomLite[]>([]);
  const [aiItems, setAiItems] = useState<IdiomLite[]>([]);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [inputLang, setInputLang] = useState<"zh" | "vi">("zh");
  const [listening, setListening] = useState(false);
  const [hand, setHand] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  // Lịch sử tra cứu (tự xóa sau 7 ngày) — hiện khi bấm vào ô tìm kiếm còn trống
  type Hist = { id: string; hanzi: string; pinyin: string };
  const [hist, setHist] = useState<Hist[] | null>(null);
  const loadHist = () => {
    if (user) fetch("/api/history", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { items: [] })).then((r: { items: Hist[] }) => setHist(r.items || [])).catch(() => setHist([]));
  };
  useEffect(() => {
    if (user && document.activeElement === inputRef.current) loadHist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  const delHist = async (id?: string) => {
    setHist((h) => (id ? (h || []).filter((x) => x.id !== id) : []));
    await fetch("/api/history", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(id ? { action: "remove", id } : { action: "clear" }) }).catch(() => {});
  };
  const recRef = useRef<SR | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);
  const resultsRef = useRef<IdiomLite[]>([]);
  const loadingRef = useRef(false);
  useEffect(() => {
    resultsRef.current = results;
    loadingRef.current = loading;
  }, [results, loading]);

  useEffect(() => {
    setQ(initial);
  }, [initial]);

  // Gợi ý tức thì từ kho (gõ đến đâu hiện đến đó)
  useEffect(() => {
    const query = q.trim();
    const id = ++reqId.current;
    if (!query) {
      setResults([]);
      setAiItems([]);
      setGuesses([]);
      return;
    }
    // Gõ đến đâu gợi ý đến đó — CHỈ lấy từ kho dữ liệu, không gọi AI ở bước này
    setLoading(true);
    setAiItems([]);
    setGuesses([]);
    setAiLoading(false);
    const t1 = setTimeout(async () => {
      try {
        const r = await api<{ results: IdiomLite[] }>(`/api/search?q=${encodeURIComponent(query)}&limit=8`);
        if (id === reqId.current) setResults(r.results);
      } catch {}
      if (id === reqId.current) setLoading(false);
    }, 160);
    return () => clearTimeout(t1);
  }, [q]);

  /** Chỉ khi bấm Tìm mà kho KHÔNG có kết quả mới nhờ AI đoán */
  const askAI = async () => {
    const query = q.trim();
    if (!query) return;
    const id = reqId.current;
    setOpen(true);
    setAiLoading(true);
    try {
      const r = await api<{ items: IdiomLite[]; guesses: Guess[] }>("/api/suggest", { json: { q: query } });
      if (id === reqId.current) {
        setAiItems(r.items);
        setGuesses(r.guesses);
      }
    } catch {}
    if (id === reqId.current) setAiLoading(false);
  };

  const submit = async () => {
    const query = q.trim();
    if (!query) return;
    for (let i = 0; i < 10 && loadingRef.current; i++) await new Promise((r) => setTimeout(r, 120));
    const found = resultsRef.current;
    if (found.length) {
      if (onSubmit) {
        setOpen(false);
        onSubmit(query);
      } else pick(found[0]);
    } else askAI();
  };

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const shownIds = new Set(results.map((r) => r.id));
  const aiOnly = aiItems.filter((a) => !shownIds.has(a.id));
  const flat: (IdiomLite | Guess)[] = [...results, ...aiOnly, ...guesses];

  const pick = (i: IdiomLite | Guess) => {
    setOpen(false);
    onPick(i);
  };

  const voice = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) {
      toast(t("search.noVoice"), "error");
      return;
    }
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Ctor();
    rec.lang = inputLang === "zh" ? "zh-CN" : "vi-VN";
    rec.interimResults = true;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0].transcript).join("");
      setQ(text.replace(/[。，,.？?！!]/g, ""));
      setOpen(true);
    };
    rec.onend = () => setListening(false);
    rec.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed") toast(t("search.micDenied"), "error");
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.nativeEvent.isComposing) return;
      if (active >= 0 && flat[active]) pick(flat[active]);
      else submit();
    } else if (e.key === "Escape") setOpen(false);
  };

  const Row = ({ item, idx, ai }: { item: IdiomLite | Guess; idx: number; ai?: boolean }) => {
    const notInDb = !("id" in item);
    const hsk = "hsk_level" in item ? hskLabel(item.hsk_level) : null;
    return (
      <li>
        <button
          onMouseEnter={() => {
            setActive(idx);
            if ("id" in item) prefetchIdiom(item.id);
          }}
          onTouchStart={() => "id" in item && prefetchIdiom(item.id)}
          onClick={() => pick(item)}
          className={`flex min-h-11 w-full items-center gap-3 rounded-sm border-2 px-3 py-2 text-left ${active === idx ? "border-black bg-buoy" : "border-transparent hover:border-black hover:bg-sand"}`}
        >
          <span className="font-han text-xl font-bold text-ink">{item.hanzi}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-deep">{item.pinyin}</span>
            <span className={`block truncate text-xs text-ink/75 ${lang === "zh" ? "font-han" : ""}`}>{lang === "zh" ? ("meaning_cn" in item && item.meaning_cn) || item.meaning_vn : item.meaning_vn || ("meaning_cn" in item ? item.meaning_cn : "")}</span>
          </span>
          {hsk && <span className="rounded-sm border-2 border-black bg-buoy px-1.5 text-[10px] font-bold text-ink">{hsk}</span>}
          {ai && <span className="ai-badge rounded-sm px-2 py-0.5 text-[10px] font-bold"><Icon n="sparkles" /> AI</span>}
          {notInDb && <span className="text-[10px] text-deep">({t("search.notInDb")})</span>}
        </button>
      </li>
    );
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <div className={`relative flex items-center gap-0.5 rounded-sm border-3 border-black bg-white shadow-[4px_4px_0_#000] focus-within:border-primary sm:gap-1 ${compact ? "p-1 pl-2" : "p-1.5 pl-2 sm:pl-4"}`}>
        <Shell className={`${compact ? "h-6 w-6" : "h-6 w-6 sm:h-8 sm:w-8"} shrink-0`} />
        <input
          ref={inputRef}
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => {
            setOpen(true);
            loadHist();
          }}
          onClick={() => {
            setOpen(true);
            if (!hist) loadHist();
          }}
          onKeyDown={onKey}
          placeholder={listening ? t("search.listening") : t("search.ph")}
          className={`min-w-0 flex-1 bg-transparent px-1.5 text-ink outline-none placeholder:text-[#5B6B7B] sm:px-2 ${compact ? "py-2 text-sm" : "py-3 text-base sm:text-lg"}`}
          aria-label={t("search.ph")}
        />
        {q && (
          <button onClick={() => { setQ(""); setOpen(false); }} aria-label="Xóa" className="grid h-9 w-8 shrink-0 place-items-center rounded-sm border-2 border-transparent text-ink hover:border-black hover:bg-sand"><Icon n="close" /></button>
        )}
        <button onClick={voice} title={t("search.voice")} className={`grid h-10 w-9 shrink-0 place-items-center rounded-sm border-2 ${listening ? "animate-glow border-black bg-coral text-ink" : "border-transparent text-ink hover:border-black hover:bg-secondary"}`}>
          <Icon n="mic" />
        </button>
        <button onClick={() => setHand(true)} title={t("search.hand")} className="grid h-10 w-9 shrink-0 place-items-center rounded-sm border-2 border-transparent text-ink hover:border-black hover:bg-secondary">
          <Icon n="pencil" />
        </button>
        <button
          onClick={() => setInputLang((l) => (l === "zh" ? "vi" : "zh"))}
          title={t("search.voiceLang")}
          className="nb-press shadow-[3px_3px_0_#000] mr-1 min-h-9 shrink-0 rounded-sm border-2 border-black bg-buoy px-2 py-1.5 text-xs font-black text-ink hover:bg-secondary"
        >
          {inputLang === "zh" ? "CN" : "VI"}
        </button>
        <button
          onClick={submit}
          className={`nb-press shrink-0 rounded-sm border-2 border-black bg-coral font-black text-ink shadow-[3px_3px_0_#000] ${compact ? "px-3 py-1.5 text-xs" : "min-h-11 px-3 py-2.5 text-sm sm:px-5"}`}
        >
          {t("search.go")}
        </button>
      </div>

      {open && !q.trim() && !!hist?.length && (
        <div className="glass animate-pop absolute inset-x-0 top-full z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-sm p-2 scrollbar-thin">
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <p className="text-xs font-black uppercase tracking-wide text-ink"><Icon n="hourglass" /> {t("hist.title")}</p>
            <button onMouseDown={(e) => e.preventDefault()} onClick={() => delHist()} className="min-h-8 rounded-sm border-2 border-black bg-white px-2 text-xs font-bold text-red-700 hover:bg-reef hover:text-ink">
              <Icon n="trash" /> {t("hist.clear")}
            </button>
          </div>
          <ul className="space-y-1">
            {hist.map((h) => (
              <li key={h.id} className="flex items-center gap-1">
                <button
                  {...prefetchProps(h.id)}
                  onClick={() => pick({ id: h.id, hanzi: h.hanzi, pinyin: h.pinyin } as IdiomLite)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-sm border-2 border-transparent px-3 py-1.5 text-left hover:border-black hover:bg-sand"
                >
                  <span className="font-han shrink-0 text-lg font-bold text-ink">{h.hanzi}</span>
                  <span className="truncate text-sm font-semibold text-deep">{h.pinyin}</span>
                </button>
                <button onMouseDown={(e) => e.preventDefault()} onClick={() => delHist(h.id)} aria-label={`${t("hist.remove")} ${h.hanzi}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-sm border-2 border-black bg-white text-ink hover:bg-reef">
                  <Icon n="close" />
                </button>
              </li>
            ))}
          </ul>
          <p className="px-2 pt-2 text-[11px] font-medium text-ink/60">{t("hist.note")}</p>
        </div>
      )}
      {open && q.trim() && (
        <div className="glass animate-pop absolute inset-x-0 top-full z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-sm p-2 scrollbar-thin">
          {loading && !results.length && <div className="skeleton m-2 h-10 rounded-sm" />}
          {!loading && !results.length && !aiOnly.length && !guesses.length && !aiLoading && (
            <button onClick={askAI} className="w-full rounded-sm p-3 text-left text-sm text-sea-700 hover:bg-sea-50">
              {t("search.none")} <b className="text-ai"><Icon n="sparkles" /> {t("search.askAi")}</b>
            </button>
          )}
          <ul>
            {results.map((r, i) => <Row key={r.id} item={r} idx={i} />)}
          </ul>
          {(aiOnly.length > 0 || guesses.length > 0 || aiLoading) && (
            <div className="mt-1 border-t border-black pt-2">
              <p className="flex items-center gap-2 px-3 pb-1 text-xs font-bold text-ai">
                {t("search.ai")}
                {aiLoading && <span className="typing-dot inline-block h-1.5 w-1.5 rounded-sm bg-ai" />}
              </p>
              <ul>
                {aiOnly.map((r, i) => <Row key={r.id} item={r} idx={results.length + i} ai />)}
                {guesses.map((g, i) => <Row key={g.hanzi} item={g} idx={results.length + aiOnly.length + i} ai />)}
              </ul>
            </div>
          )}
        </div>
      )}
      {hand && <HandwritingPad onClose={() => setHand(false)} onPick={(c) => { setQ((x) => x + c); setOpen(true); }} />}
    </div>
  );
}
