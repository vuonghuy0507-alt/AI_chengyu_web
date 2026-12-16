"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { api } from "@/lib/client";
import { hskLabel, type IdiomLite } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Shell } from "../Decor";
import HandwritingPad from "./HandwritingPad";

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
  const { t } = useLang();
  const { toast } = useApp();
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
          onMouseEnter={() => setActive(idx)}
          onClick={() => pick(item)}
          className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition ${active === idx ? "bg-sea-100" : "hover:bg-sea-50"}`}
        >
          <span className="font-han text-xl font-bold text-sea-900">{item.hanzi}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-sea-600">{item.pinyin}</span>
            <span className="block truncate text-xs text-sea-800/70">{item.meaning_vn || ("meaning_cn" in item ? item.meaning_cn : "")}</span>
          </span>
          {hsk && <span className="rounded-md bg-sea-100 px-1.5 text-[10px] font-bold text-sea-700">{hsk}</span>}
          {ai && <span className="ai-badge rounded-full px-2 py-0.5 text-[10px] font-bold">✨ AI</span>}
          {notInDb && <span className="text-[10px] text-sea-700/60">({t("search.notInDb")})</span>}
        </button>
      </li>
    );
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <div className={`relative flex items-center gap-1 rounded-full border-2 border-sea-200 bg-white/95 shadow-[0_10px_30px_rgba(2,136,209,.18)] transition focus-within:border-sea-500 focus-within:ring-4 focus-within:ring-sea-200/60 ${compact ? "p-1 pl-3" : "p-1.5 pl-4"}`}>
        <Shell className={`${compact ? "h-6 w-6" : "h-8 w-8"} shrink-0`} />
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={listening ? t("search.listening") : t("search.ph")}
          className={`min-w-0 flex-1 bg-transparent px-2 text-sea-900 outline-none placeholder:text-sea-700/45 ${compact ? "py-2 text-sm" : "py-3 text-base sm:text-lg"}`}
          aria-label={t("search.ph")}
        />
        {q && (
          <button onClick={() => { setQ(""); setOpen(false); }} aria-label="Xóa" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sea-700/60 hover:bg-sea-100">✕</button>
        )}
        <button onClick={voice} title={t("search.voice")} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${listening ? "animate-glow bg-coral text-white" : "text-sea-700 hover:bg-sea-100"}`}>
          🎤
        </button>
        <button onClick={() => setHand(true)} title={t("search.hand")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sea-700 hover:bg-sea-100">
          ✍️
        </button>
        <button
          onClick={() => setInputLang((l) => (l === "zh" ? "vi" : "zh"))}
          title={t("search.voiceLang")}
          className="mr-1 shrink-0 rounded-full bg-sea-100 px-2.5 py-1.5 text-xs font-black text-sea-700 hover:bg-sea-200"
        >
          {inputLang === "zh" ? "CN" : "VI"}
        </button>
        <button
          onClick={submit}
          className={`shrink-0 rounded-full bg-gradient-to-r from-coral to-coral-dark font-bold text-white shadow ${compact ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm sm:px-5"}`}
        >
          {t("search.go")}
        </button>
      </div>

      {open && q.trim() && (
        <div className="glass animate-pop absolute inset-x-0 top-full z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-3xl p-2 scrollbar-thin">
          {loading && !results.length && <div className="skeleton m-2 h-10 rounded-2xl" />}
          {!loading && !results.length && !aiOnly.length && !guesses.length && !aiLoading && (
            <button onClick={askAI} className="w-full rounded-2xl p-3 text-left text-sm text-sea-700 hover:bg-sea-50">
              {t("search.none")} <b className="text-ai">✨ {t("search.askAi")}</b>
            </button>
          )}
          <ul>
            {results.map((r, i) => <Row key={r.id} item={r} idx={i} />)}
          </ul>
          {(aiOnly.length > 0 || guesses.length > 0 || aiLoading) && (
            <div className="mt-1 border-t border-sea-200/60 pt-2">
              <p className="flex items-center gap-2 px-3 pb-1 text-xs font-bold text-ai">
                {t("search.ai")}
                {aiLoading && <span className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-ai" />}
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
