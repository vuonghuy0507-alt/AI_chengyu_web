"use client";

import { useCallback, useEffect, useState } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { api, copyText, lsGet, lsSet } from "@/lib/client";
import { downloadCardPng } from "@/lib/cardImage";
import { hskLabel, splitPipe, type Idiom } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { Bubbles, Shell, Starfish } from "@/components/Decor";
import SaveToDeck, { deckName, type DeckInfo } from "@/components/SaveToDeck";

import { Icon } from "@/components/pixel/Pixel";
import Portal from "@/components/Portal";
import SpeakButton from "@/components/SpeakButton";
type Item = Idiom & { hanviet: string };
type Field = "hanzi" | "pinyin" | "hanviet" | "meaning_vn" | "meaning_cn" | "example" | "story";
interface Custom {
  front: Field[];
  back: Field[];
  frontNote: string;
  backNote: string;
}
const DEFAULT: Custom = { front: ["hanzi"], back: ["pinyin", "meaning_vn", "example"], frontNote: "", backNote: "" };
const FIELD_KEY: Record<Field, DictKey> = {
  hanzi: "fl.hanzi",
  pinyin: "fl.pinyin",
  hanviet: "fl.hanviet",
  meaning_vn: "fl.meaning_vn",
  meaning_cn: "fl.meaning_cn",
  example: "fl.example",
  story: "fl.story",
};
const ALL_FIELDS = Object.keys(FIELD_KEY) as Field[];
const DEFAULT_ZH: Custom = { front: ["hanzi"], back: ["pinyin", "meaning_cn", "example"], frontNote: "", backNote: "" };

function fieldValue(i: Item, f: Field): string {
  const ex = splitPipe(i.example_hanzi)[0];
  const exVi = splitPipe(i.example_vi)[0];
  switch (f) {
    case "hanzi": return i.hanzi;
    case "pinyin": return i.pinyin;
    case "hanviet": return i.hanviet;
    case "meaning_vn": return i.meaning_vn || (i as { meaning_vi?: string }).meaning_vi || "";
    case "meaning_cn": return i.meaning_cn || "";
    case "example": return ex ? `${ex.replace(/[～~]/g, i.hanzi)}${exVi ? `\n→ ${exVi}` : ""}` : "";
    case "story": {
      const s = i.story_vn || (i as { story_vi?: string }).story_vi || i.story_cn || "";
      return s.length > 160 ? s.slice(0, 160) + "…" : s;
    }
  }
}

function Face({ item, fields, note, side }: { item: Item; fields: Field[]; note: string; side: "front" | "back" }) {
  return (
    <div className={`flex h-full flex-col items-center justify-center gap-2 overflow-y-auto p-5 text-center scrollbar-thin`}>
      {fields.map((f) => {
        const v = fieldValue(item, f);
        if (!v) return null;
        if (f === "hanzi")
          return <p key={f} className={`font-han font-black tracking-[0.15em] ${side === "front" ? "text-5xl text-[#C2410C]" : "text-3xl text-[#C2410C]"}`}>{v}</p>;
        if (f === "pinyin") return <p key={f} className="text-lg font-bold text-sea-700">{v}</p>;
        if (f === "hanviet") return <p key={f} className="rounded-sm bg-amber-100 px-3 py-0.5 text-sm font-semibold capitalize text-amber-800 border-2 border-black">{v}</p>;
        if (f === "example")
          return <p key={f} className="font-han whitespace-pre-line rounded-sm bg-white px-3 py-2 text-sm text-sea-900 border-2 border-black">{v}</p>;
        if (f === "meaning_cn") return <p key={f} className="font-han text-sm text-sea-900">{v}</p>;
        return <p key={f} className="text-sm text-sea-900">{v}</p>;
      })}
      {note && <p className="whitespace-pre-line rounded-sm bg-coral/10 px-3 py-2 text-sm font-medium text-[#C2410C] border-2 border-black"><Icon n="notes" /> {note}</p>}
    </div>
  );
}

function FlipCard({ item, custom, big = false, hint, tone = "bg-white" }: { item: Item; custom: Custom; big?: boolean; hint: string; tone?: string }) {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    setFlipped(false);
  }, [item.id]);
  return (
    <div className={`flip-scene ${big ? "h-[420px]" : "h-72"} w-full cursor-pointer`} onClick={() => setFlipped((f) => !f)} role="button" aria-label={hint}>
      <div className={`flip-inner h-full w-full ${flipped ? "flipped" : ""}`}>
        <div className={`flip-face water-card overflow-hidden rounded-sm ${tone}`}>
          <Bubbles count={5} className="opacity-50" />
          <Face item={item} fields={custom.front} note={custom.frontNote} side="front" />
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] font-semibold text-deep"><Icon n="reload" /> {hint}</span>
          {hskLabel(item.hsk_level) && <span className="absolute right-4 top-4 rounded-sm border-2 border-black bg-white px-2 text-[11px] font-bold text-ink">{hskLabel(item.hsk_level)}</span>}
        </div>
        <div className="flip-face flip-back overflow-hidden rounded-sm border-3 border-black bg-white shadow-[6px_6px_0_#000]">
          <Face item={item} fields={custom.back} note={custom.backNote} side="back" />
        </div>
      </div>
    </div>
  );
}

function CustomizeModal({ item, value, onSave, onClose }: { item: Item; value: Custom; onSave: (c: Custom | null) => void; onClose: () => void }) {
  const { t } = useLang();
  const [c, setC] = useState<Custom>(value);
  const toggle = (side: "front" | "back", f: Field) =>
    setC((x) => ({ ...x, [side]: x[side].includes(f) ? x[side].filter((y) => y !== f) : ALL_FIELDS.filter((y) => x[side].includes(y) || y === f) }));
  return (
    <Portal>
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/80 p-3" onClick={onClose}>
      <div className="glass animate-pop max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-sm p-5 sm:p-7 scrollbar-thin" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-sea-800"><Icon n="palette" /> {t("f.custom")} · <span className="font-han text-[#C2410C]">{item.hanzi}</span></h2>
          <button onClick={onClose} className="text-2xl text-sea-700">×</button>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {(["front", "back"] as const).map((side) => (
            <div key={side} className="rounded-sm bg-white p-4 border-3 border-black">
              <p className="mb-2 font-bold text-sea-800">{side === "front" ? <><Icon n="waves" /> {t("f.front")}</> : <><Icon n="shell" /> {t("f.back")}</>}</p>
              <p className="mb-1 text-xs font-semibold text-deep">{t("f.fields")}</p>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {ALL_FIELDS.map((f) => (
                  <label key={f} className={`cursor-pointer rounded-sm px-2.5 py-1 text-xs font-semibold ring-2 transition ${c[side].includes(f) ? "bg-sea-600 text-ink ring-black" : "bg-white text-sea-700 ring-black"}`}>
                    <input type="checkbox" className="sr-only" checked={c[side].includes(f)} onChange={() => toggle(side, f)} />
                    {t(FIELD_KEY[f])}
                  </label>
                ))}
              </div>
              <label className="mb-1 block text-xs font-semibold text-deep">{t("f.note")}</label>
              <textarea
                value={side === "front" ? c.frontNote : c.backNote}
                onChange={(e) => setC((x) => ({ ...x, [side === "front" ? "frontNote" : "backNote"]: e.target.value }))}
                rows={3}
                placeholder={t("f.notePh")}
                className="w-full rounded-sm border-2 border-black bg-white p-3 text-sm outline-none focus:border-sea-500"
              />
              <div className="mt-3 h-56 overflow-hidden rounded-sm bg-white border-3 border-black">
                <Face item={item} fields={c[side]} note={side === "front" ? c.frontNote : c.backNote} side={side} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button onClick={() => onSave(null)} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-4 py-2.5 text-sm font-semibold text-sea-700 border-2 border-black"><Icon n="repeat" /> {t("f.reset")}</button>
          <button onClick={() => onSave(c)} className="nb-press rounded-sm bg-coral px-6 py-2.5 text-sm font-bold text-ink shadow border-2 border-black"><Icon n="save" /> {t("f.saveChange")}</button>
        </div>
      </div>
    </div>
    </Portal>
  );
}

type Tab = "hsk" | "topic" | "mine";
type Source =
  | { kind: "hsk"; level: string }
  | { kind: "topic"; slug: string; title: string }
  | { kind: "ai"; topic: string }
  | { kind: "deck"; deck: DeckInfo };
interface Topic {
  slug: string;
  vi: string;
  zh: string;
}
const TONES = ["bg-white", "bg-[#FFF0C2]", "bg-[#DCEEFF]", "bg-[#FFD3E2]"];
const TILE = ["bg-primary", "bg-buoy", "bg-kelp", "bg-reef", "bg-secondary", "bg-coral", "bg-white"];

export default function FlashcardsPage() {
  const { t, lang } = useLang();
  const { user, toast, navigate } = useApp();
  const [tab, setTab] = useState<Tab>("mine");
  const [source, setSource] = useState<Source | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [hskInfo, setHskInfo] = useState<{ levels: string[]; counts: Record<string, number> } | null>(null);
  const [hskPage, setHskPage] = useState({ page: 0, total: 0 });
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [decks, setDecks] = useState<DeckInfo[] | null>(null);
  const [customs, setCustoms] = useState<Record<string, Custom>>({});
  const [mode, setMode] = useState<"grid" | "slide">("grid");
  const [pos, setPos] = useState(0);
  const [editing, setEditing] = useState<Item | null>(null);
  const [picker, setPicker] = useState<Item | null>(null);
  const [aiTopic, setAiTopic] = useState("");
  const [aiCount, setAiCount] = useState(10);
  const [newDeck, setNewDeck] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const key = user ? `chengyu:fc:${user.id}` : null;
  const zh = lang === "zh";

  const loadSaved = useCallback(() => api<{ ids: string[] }>("/api/decks?saved=1").then((r) => setSavedIds(new Set(r.ids.map(String)))).catch(() => {}), []);
  const loadDecks = useCallback(() => {
    loadSaved();
    return api<{ decks: DeckInfo[] }>("/api/decks").then((r) => setDecks(r.decks)).catch(() => setDecks([]));
  }, [loadSaved]);
  // đổi bộ thẻ đang xem -> thoát chế độ chọn
  useEffect(() => {
    setSelecting(false);
    setSel(new Set());
  }, [source]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "hsk" || q === "topic" || q === "mine") setTab(q);
    loadDecks();
  }, [loadDecks]);
  useEffect(() => {
    if (tab === "hsk" && !hskInfo) api<{ levels: string[]; counts: Record<string, number> }>("/api/flash?kind=hsk").then(setHskInfo).catch(() => setHskInfo({ levels: [], counts: {} }));
    if (tab === "topic" && !topics) api<{ topics: Topic[] }>("/api/flash?kind=topics").then((r) => setTopics(r.topics)).catch(() => setTopics([]));
  }, [tab, hskInfo, topics]);
  useEffect(() => {
    if (key) setCustoms(lsGet<Record<string, Custom>>(key, {}));
  }, [key]);

  const open = async (src: Source) => {
    setSource(src);
    setItems(null);
    setPos(0);
    try {
      if (src.kind === "hsk") {
        const r = await api<{ items: Item[]; total: number }>(`/api/flash?kind=hsk&level=${encodeURIComponent(src.level)}&page=0`);
        setItems(r.items);
        setHskPage({ page: 0, total: r.total });
      } else if (src.kind === "topic") {
        setItems((await api<{ items: Item[] }>(`/api/flash?kind=topic&slug=${src.slug}`)).items);
      } else if (src.kind === "deck") {
        setItems((await api<{ items: Item[] }>(`/api/decks?id=${encodeURIComponent(src.deck.id)}`)).items);
      }
    } catch {
      setItems([]);
      toast(t("toast.error"), "error");
    }
  };
  const moreHsk = async () => {
    if (source?.kind !== "hsk") return;
    setBusy(true);
    try {
      const page = hskPage.page + 1;
      const r = await api<{ items: Item[]; total: number }>(`/api/flash?kind=hsk&level=${encodeURIComponent(source.level)}&page=${page}`);
      setItems((xs) => [...(xs || []), ...r.items]);
      setHskPage({ page, total: r.total });
    } finally {
      setBusy(false);
    }
  };
  const runAi = async () => {
    const tp = aiTopic.trim();
    if (tp.length < 2) return;
    setSource({ kind: "ai", topic: tp });
    setItems(null);
    setPos(0);
    try {
      const r = await api<{ items: Item[] }>("/api/flash", { json: { topic: tp, count: aiCount } });
      setItems(r.items);
      if (!r.items.length) toast(t("fl2.aiNone"), "info");
    } catch {
      setItems([]);
      toast(t("fl2.aiFail"), "error");
    }
  };
  const saveAsDeck = async () => {
    if (!items?.length || !source) return;
    const name = source.kind === "ai" ? source.topic : source.kind === "topic" ? source.title : source.kind === "hsk" ? `HSK ${source.level}` : "";
    setBusy(true);
    try {
      await api("/api/decks", { json: { action: "create", name, topic: name, ids: items.map((i) => String(i.id)) } });
      toast(`${t("deck.addedTo")} ${name}`);
      await loadDecks();
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setBusy(false);
    }
  };
  const createDeck = async () => {
    const n = newDeck.trim();
    if (!n) return;
    try {
      await api("/api/decks", { json: { action: "create", name: n } });
      setNewDeck("");
      await loadDecks();
      toast(`${t("deck.created")} ${n}`);
    } catch {
      toast(t("toast.error"), "error");
    }
  };
  const renameDeck = async (d: DeckInfo) => {
    const n = window.prompt(t("deck.renamePh"), d.name)?.trim();
    if (!n) return;
    await api("/api/decks", { json: { action: "rename", deckId: d.id, name: n } }).catch(() => toast(t("toast.error"), "error"));
    setSource({ kind: "deck", deck: { ...d, name: n } });
    loadDecks();
  };
  const deleteDeck = async (d: DeckInfo) => {
    if (!window.confirm(t("deck.confirmDel").replace("{w}", d.name))) return;
    await api("/api/decks", { json: { action: "delete", deckId: d.id } }).catch(() => toast(t("toast.error"), "error"));
    setSource(null);
    loadDecks();
  };

  const customOf = useCallback((id: string) => customs[id] || (zh ? DEFAULT_ZH : DEFAULT), [customs, zh]);
  const saveCustom = (id: string, c: Custom | null) => {
    const next = { ...customs };
    if (c) next[id] = c;
    else delete next[id];
    setCustoms(next);
    if (key) lsSet(key, next);
    setEditing(null);
    toast(c ? t("f.savedCfg") : t("f.resetDone"), c ? "success" : "info");
  };
  const textOf = (i: Item) => {
    const c = customOf(String(i.id));
    const side = (fs: Field[], note: string) => [...fs.map((f) => fieldValue(i, f)).filter(Boolean), note].filter(Boolean).join("\n");
    return `【${t("f.front")}】\n${side(c.front, c.frontNote)}\n\n【${t("f.back")}】\n${side(c.back, c.backNote)}`;
  };
  const owned = source?.kind === "deck";
  /** Lưu nhanh 1 thẻ (bộ chủ đề / HSK / AI) vào bộ thẻ chung — không cần sang trang tra cứu */
  const quickSave = async (i: Item) => {
    const id = String(i.id);
    try {
      await api("/api/decks", { json: { action: "add", deckId: "default", idiomId: id } });
      setSavedIds((xs) => new Set(xs).add(id));
      toast(`${t("deck.addedTo")} ${t("deck.default")}`);
      loadDecks();
    } catch {
      toast(t("toast.error"), "error");
    }
  };
  const toggleSel = (id: string) =>
    setSel((xs) => {
      const n = new Set(xs);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const selectAll = () => setSel(new Set((items || []).map((i) => String(i.id))));
  const saveSelected = async () => {
    if (!sel.size) return;
    setBusy(true);
    try {
      const r = await api<{ n: number }>("/api/decks", { json: { action: "addMany", deckId: "default", ids: [...sel] } });
      setSavedIds((xs) => new Set([...xs, ...sel]));
      toast(t("fl2.savedMany").replace("{n}", String(r.n ?? sel.size)));
      setSelecting(false);
      setSel(new Set());
      loadDecks();
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setBusy(false);
    }
  };
  const removeSelected = async () => {
    if (source?.kind !== "deck" || !sel.size) return;
    if (!window.confirm(t("fl2.confirmDelMany").replace("{n}", String(sel.size)))) return;
    setBusy(true);
    try {
      await api("/api/decks", { json: { action: "removeMany", deckId: source.deck.id, ids: [...sel] } });
      setItems((xs) => (xs || []).filter((x) => !sel.has(String(x.id))));
      setPos(0);
      setSel(new Set());
      setSelecting(false);
      toast(t("toast.unsaved"), "info");
      loadDecks();
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setBusy(false);
    }
  };
  const practiceSelected = () => {
    if (source?.kind !== "deck" || !sel.size) return;
    const ids = [...sel].slice(0, 30);
    if (sel.size > 30) toast(t("ex.capped").split("{n}").join("30"), "info");
    navigate(`/exercises?src=flash&deck=${encodeURIComponent(source.deck.id)}&ids=${ids.join(",")}`);
  };
  const remove = async (i: Item) => {
    if (source?.kind !== "deck") return;
    if (!window.confirm(t("f.confirmDel").replace("{w}", i.hanzi))) return;
    try {
      await api("/api/decks", { json: { action: "remove", deckId: source.deck.id, idiomId: i.id } });
      setItems((xs) => (xs || []).filter((x) => x.id !== i.id));
      setPos((p) => Math.max(0, Math.min(p, (items?.length || 1) - 2)));
      toast(t("toast.unsaved"), "info");
      loadDecks();
    } catch {
      toast(t("toast.error"), "error");
    }
  };

  useEffect(() => {
    if (mode !== "slide" || !items?.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setPos((p) => (p + 1) % items.length);
      if (e.key === "ArrowLeft") setPos((p) => (p - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, items]);

  const btn = "nb-press min-h-9 rounded-sm border-2 border-black px-2.5 py-1.5 text-xs font-bold text-ink shadow-[2px_2px_0_#000]";
  const Actions = ({ i }: { i: Item }) => (
    <div className="mt-3 flex flex-wrap justify-center gap-1.5">
      <button onClick={() => setEditing(i)} className={`${btn} bg-primary`}><Icon n="palette" /> {t("f.custom")}</button>
      <SpeakButton text={i.hanzi} className={`${btn} bg-coral`} />
      <button onClick={async () => { if (await copyText(textOf(i))) toast(t("toast.copied")); }} className={`${btn} bg-white`}><Icon n="copy" /> {t("f.copy")}</button>
      <button onClick={() => downloadCardPng({ hanzi: i.hanzi, pinyin: i.pinyin, hanviet: zh ? "" : i.hanviet, meaning: (zh ? i.meaning_cn : i.meaning_vn) || i.meaning_cn || i.meaning_vn || "", example: splitPipe(i.example_hanzi)[0], hsk: hskLabel(i.hsk_level) }, `flashcard-${i.hanzi}.png`)} className={`${btn} bg-white`}><Icon n="download" /> {t("f.download")}</button>
      {owned ? (
        <button onClick={() => remove(i)} className={`${btn} bg-white text-red-700`}><Icon n="trash" /> {t("f.delete")}</button>
      ) : savedIds.has(String(i.id)) ? (
        <button onClick={() => setPicker(i)} title={t("fl2.manageDecks")} className={`${btn} bg-kelp`}><Icon n="check" /> {t("fl2.saved")}</button>
      ) : (
        <button onClick={() => quickSave(i)} className={`${btn} bg-buoy`}><Icon n="shell" /> {t("fl2.saveCard")}</button>
      )}
    </div>
  );

  const TABS: { id: Tab; label: DictKey; icon: "trophy" | "bulb" | "cards" }[] = [
    { id: "hsk", label: "fl2.tabHsk", icon: "trophy" },
    { id: "topic", label: "fl2.tabTopic", icon: "bulb" },
    { id: "mine", label: "fl2.tabMine", icon: "cards" },
  ];
  const sourceTitle = !source
    ? ""
    : source.kind === "hsk"
      ? `HSK ${source.level}`
      : source.kind === "topic"
        ? source.title
        : source.kind === "ai"
          ? `${t("fl2.aiTitle")}: ${source.topic}`
          : deckName(source.deck, t);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-8">
      {/* tiêu đề + 3 phần */}
      <div className="content-plate mb-6 flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <div className="min-w-[11rem] flex-1">
          <h1 className="font-display text-3xl font-black text-ink">{t("f.title")}</h1>
          <p className="text-sm font-medium text-ink/80">{t("fl2.sub")}</p>
        </div>
        <div role="tablist" className="flex w-full flex-wrap gap-2 sm:w-auto">
          {TABS.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => { setTab(x.id); setSource(null); }}
              className={`nb-press flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-sm border-2 border-black px-2 py-1.5 text-xs font-black shadow-[3px_3px_0_#000] sm:flex-none sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2 sm:text-sm ${tab === x.id ? "bg-coral text-ink" : "bg-white text-ink"}`}
            >
              <Icon n={x.icon} /> {t(x.label)}
            </button>
          ))}
        </div>
      </div>

      {source ? (
        /* ------------------------- XEM MỘT BỘ THẺ ------------------------- */
        <div>
          <div className="content-plate mb-5 flex flex-wrap items-center gap-2 p-3 sm:p-4">
            <button onClick={() => setSource(null)} className={`${btn} bg-white`}><Icon n="arrowLeft" /> {t("fl2.back")}</button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-black text-ink">{sourceTitle}</p>
              <p className="text-xs font-semibold text-ink/70">{items ? `${items.length}${source.kind === "hsk" ? ` / ${hskPage.total}` : ""} ${t("f.count")}` : t("common.loading")}</p>
            </div>
            {!!items?.length && (
              <div className="flex rounded-sm border-2 border-black bg-white text-sm font-black shadow-[2px_2px_0_#000]">
                {(["grid", "slide"] as const).map((m) => (
                  <button key={m} onClick={() => setMode(m)} className={`min-h-9 px-3 ${m === "slide" ? "border-l-2 border-black" : ""} ${mode === m ? "bg-coral text-ink" : "text-ink hover:bg-secondary"}`}>
                    {m === "grid" ? <><Icon n="grid" /> {t("f.grid")}</> : <><Icon n="play" /> {t("f.slide")}</>}
                  </button>
                ))}
              </div>
            )}
            {!!items?.length && (
              <button onClick={() => { setSelecting((v) => !v); setSel(new Set()); }} aria-pressed={selecting} className={`${btn} ${selecting ? "bg-ink text-white" : "bg-white"}`}>
                <Icon n="check" /> {selecting ? t("fl2.selectDone") : t("fl2.select")}
              </button>
            )}
            {owned && !!items?.length && (
              <button onClick={() => navigate(`/exercises?src=flash&deck=${encodeURIComponent((source as { deck: DeckInfo }).deck.id)}`)} className={`${btn} bg-primary`}><Icon n="star" /> {t("f.practice")}</button>
            )}
            {!owned && !!items?.length && (
              <button disabled={busy} onClick={saveAsDeck} className={`${btn} bg-buoy disabled:opacity-50`}><Icon n="save" /> {t("fl2.saveDeck")}</button>
            )}
            {owned && !(source as { deck: DeckInfo }).deck.isDefault && (
              <>
                <button onClick={() => renameDeck((source as { deck: DeckInfo }).deck)} className={`${btn} bg-white`}><Icon n="pencil" /> {t("deck.rename")}</button>
                <button onClick={() => deleteDeck((source as { deck: DeckInfo }).deck)} className={`${btn} bg-white text-red-700`}><Icon n="trash" /> {t("deck.delete")}</button>
              </>
            )}
          </div>

          {selecting && !!items?.length && (
            <div className="content-plate sticky top-[calc(var(--nav-h)+8px)] z-20 mb-5 flex flex-wrap items-center gap-2 p-3">
              <span className="text-sm font-black text-ink">{t("fl2.selected").replace("{n}", String(sel.size)).replace("{total}", String(items.length))}</span>
              <button onClick={selectAll} className={`${btn} bg-buoy`}><Icon n="check" /> {t("ex.selectAll")}</button>
              <button onClick={() => setSel(new Set())} disabled={!sel.size} className={`${btn} bg-white disabled:opacity-50`}><Icon n="close" /> {t("ex.clearAll")}</button>
              <span className="ml-auto flex flex-wrap gap-2">
                {owned ? (
                  <>
                    <button onClick={practiceSelected} disabled={!sel.size} className={`${btn} bg-primary disabled:opacity-50`}><Icon n="star" /> {t("f.practice")}</button>
                    <button onClick={removeSelected} disabled={!sel.size || busy} className={`${btn} bg-white text-red-700 disabled:opacity-50`}><Icon n="trash" /> {t("fl2.delSelected")}</button>
                  </>
                ) : (
                  <button onClick={saveSelected} disabled={!sel.size || busy} className={`${btn} bg-buoy disabled:opacity-50`}><Icon n="shell" /> {t("fl2.saveSelected")}</button>
                )}
              </span>
            </div>
          )}

          {!items ? (
            source.kind === "ai" ? (
              <div className="content-plate flex flex-col items-center gap-3 py-10 text-center">
                <div className="px-loader" aria-hidden><i /><i /><i /><i /></div>
                <p className="font-bold text-ink">{t("fl2.aiRunning")}</p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_, k) => <div key={k} className="skeleton h-72 rounded-sm" />)}
              </div>
            )
          ) : items.length === 0 ? (
            <div className="content-plate flex flex-col items-center gap-4 p-10 text-center">
              <Shell className="h-16 w-16" />
              <p className="max-w-md text-ink">{owned ? t("f.empty") : t("fl2.aiNone")}</p>
              {owned && (
                <button onClick={() => navigate("/dictionary")} className={`${btn} bg-coral px-5 py-2.5 text-sm`}><Icon n="search" /> {t("f.goDict")}</button>
              )}
            </div>
          ) : mode === "grid" ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((i, k) => {
                  const on = sel.has(String(i.id));
                  return (
                    <div key={i.id} className={`animate-pop relative ${selecting && on ? "outline outline-4 outline-offset-4 outline-coral" : ""}`}>
                      {selecting && (
                        <button
                          onClick={() => toggleSel(String(i.id))}
                          aria-pressed={on}
                          aria-label={i.hanzi}
                          className={`absolute -left-2 -top-2 z-20 grid h-9 w-9 place-items-center rounded-sm border-3 border-black text-lg shadow-[2px_2px_0_#000] ${on ? "bg-coral text-ink" : "bg-white text-transparent"}`}
                        >
                          <Icon n="check" />
                        </button>
                      )}
                      <FlipCard item={i} custom={customOf(String(i.id))} hint={t("f.flip")} tone={TONES[k % 4]} />
                      <Actions i={i} />
                    </div>
                  );
                })}
              </div>
              {source.kind === "hsk" && items.length < hskPage.total && (
                <div className="mt-6 text-center">
                  <button disabled={busy} onClick={moreHsk} className={`${btn} bg-white px-5 py-2.5 text-sm disabled:opacity-50`}><Icon n="plus" /> {t("fl2.more")}</button>
                </div>
              )}
            </>
          ) : (
            <div className="mx-auto max-w-xl">
              <div className="mb-3 h-4 overflow-hidden rounded-sm border-2 border-black bg-white">
                <div className="h-full border-r-2 border-black bg-primary transition-all" style={{ width: `${((pos + 1) / items.length) * 100}%` }} />
              </div>
              {items[pos] && (
                <>
                  <FlipCard item={items[pos]} custom={customOf(String(items[pos].id))} big hint={t("f.flip")} />
                  <Actions i={items[pos]} />
                </>
              )}
              <div className="mt-5 flex items-center justify-between">
                <button onClick={() => setPos((p) => (p - 1 + items.length) % items.length)} className={`${btn} bg-white px-5 py-2.5 text-sm`}>← {t("f.prev")}</button>
                <span className="title-plate !px-3 !py-1 font-bold">{pos + 1} / {items.length}</span>
                <button onClick={() => setPos((p) => (p + 1) % items.length)} className={`${btn} bg-white px-5 py-2.5 text-sm`}>{t("f.next")} →</button>
              </div>
              <Starfish className="mx-auto mt-6 h-10 w-10 animate-spin-slow" />
            </div>
          )}
        </div>
      ) : tab === "hsk" ? (
        /* ------------------------- 1. THEO BẬC HSK ------------------------- */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {!hskInfo
            ? Array.from({ length: 7 }, (_, k) => <div key={k} className="skeleton h-32 rounded-sm" />)
            : hskInfo.levels.map((l, k) => (
                <button key={l} onClick={() => open({ kind: "hsk", level: l })} className={`water-card nb-press flex flex-col items-start gap-2 rounded-sm p-5 text-left ${TONES[k % 4]}`}>
                  <span className={`grid h-12 w-12 place-items-center rounded-sm border-3 border-black text-sm font-black text-ink shadow-[3px_3px_0_#000] ${TILE[k % TILE.length]}`}>{l}</span>
                  <p className="text-xl font-black text-ink">HSK {l}</p>
                  <p className="text-sm font-semibold text-ink/75">{(hskInfo.counts[l] ?? 0).toLocaleString()} {t("f.count")}</p>
                </button>
              ))}
          {hskInfo && hskInfo.levels.every((l) => !hskInfo.counts[l]) && <p className="content-plate col-span-full text-ink">{t("fl2.hskEmpty")}</p>}
        </div>
      ) : tab === "topic" ? (
        /* ------------------------- 2. THEO CHỦ ĐỀ ------------------------- */
        <div className="space-y-6">
          <div className="content-plate p-5 sm:p-6">
            <h2 className="text-lg font-black text-ink"><Icon n="sparkles" /> {t("fl2.aiTitle")}</h2>
            <p className="mt-1 text-sm text-ink/80">{t("fl2.aiSub")}</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-xs font-black text-ink">{t("fl2.topic")}</span>
                <input value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runAi()} maxLength={80} placeholder={t("fl2.topicPh")} className="min-h-11 w-full rounded-sm border-2 border-black bg-white px-3 text-ink outline-none focus:border-primary" />
              </label>
              <label className="sm:w-56">
                <span className="mb-1 block text-xs font-black text-ink">{t("fl2.count")}: {aiCount}</span>
                <input type="range" min={5} max={30} step={1} value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))} className="h-11 w-full accent-[#FF6B35]" />
              </label>
              <button onClick={runAi} disabled={aiTopic.trim().length < 2} className="nb-press min-h-11 rounded-sm border-3 border-black bg-coral px-5 font-black text-ink shadow-[4px_4px_0_#000] disabled:opacity-50"><Icon n="sparkles" /> {t("fl2.create")}</button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!topics
              ? Array.from({ length: 6 }, (_, k) => <div key={k} className="skeleton h-28 rounded-sm" />)
              : topics.map((tp, k) => (
                  <button key={tp.slug} onClick={() => open({ kind: "topic", slug: tp.slug, title: zh ? tp.zh : tp.vi })} className={`water-card nb-press flex items-center gap-3 rounded-sm p-5 text-left ${TONES[k % 4]}`}>
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-sm border-3 border-black text-xl text-ink shadow-[3px_3px_0_#000] ${TILE[k % TILE.length]}`}><Icon n="bulb" /></span>
                    <span className="min-w-0">
                      <span className={`block text-lg font-black text-ink ${zh ? "font-han" : ""}`}>{zh ? tp.zh : tp.vi}</span>
                      <span className="block text-xs font-semibold text-ink/70">{t("fl2.topicHint")}</span>
                    </span>
                  </button>
                ))}
          </div>
        </div>
      ) : (
        /* ------------------------- 3. BỘ THẺ CỦA BẠN ------------------------- */
        <div className="space-y-5">
          <div className="content-plate flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
            <span className="text-sm font-black text-ink"><Icon n="plus" /> {t("deck.new")}</span>
            <input value={newDeck} onChange={(e) => setNewDeck(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createDeck()} maxLength={60} placeholder={t("deck.namePh")} className="min-h-11 min-w-0 flex-1 rounded-sm border-2 border-black bg-white px-3 text-ink outline-none focus:border-primary" />
            <button onClick={createDeck} disabled={!newDeck.trim()} className="nb-press min-h-11 rounded-sm border-2 border-black bg-coral px-5 font-black text-ink shadow-[3px_3px_0_#000] disabled:opacity-50">{t("deck.create")}</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!decks
              ? Array.from({ length: 3 }, (_, k) => <div key={k} className="skeleton h-28 rounded-sm" />)
              : decks.map((d, k) => (
                  <button key={d.id} onClick={() => open({ kind: "deck", deck: d })} className={`water-card nb-press flex items-center gap-3 rounded-sm p-5 text-left ${TONES[k % 4]}`}>
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-sm border-3 border-black text-xl text-ink shadow-[3px_3px_0_#000] ${TILE[k % TILE.length]}`}><Icon n={d.isDefault ? "shell" : "cards"} /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-lg font-black text-ink">{deckName(d, t)}</span>
                      <span className="block text-xs font-semibold text-ink/70">{d.count} {t("f.count")}</span>
                    </span>
                  </button>
                ))}
          </div>
        </div>
      )}

      {editing && <CustomizeModal item={editing} value={customOf(String(editing.id))} onClose={() => setEditing(null)} onSave={(c) => saveCustom(String(editing.id), c)} />}
      {picker && <SaveToDeck idiomId={String(picker.id)} hanzi={picker.hanzi} onClose={() => { setPicker(null); loadDecks(); }} />}
    </div>
  );
}
