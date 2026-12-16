"use client";

import { useCallback, useEffect, useState } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { api, copyText, downloadText, lsGet, lsSet, speak } from "@/lib/client";
import { hskLabel, splitPipe, type Idiom } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { Bubbles, Shell, Starfish } from "@/components/Decor";
import { RealFish } from "@/components/ocean/SeaLife";

import { Icon } from "@/components/pixel/Pixel";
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
    case "meaning_vn": return i.meaning_vn || "";
    case "meaning_cn": return i.meaning_cn || "";
    case "example": return ex ? `${ex.replace(/[～~]/g, i.hanzi)}${exVi ? `\n→ ${exVi}` : ""}` : "";
    case "story": {
      const s = i.story_vn || i.story_cn || "";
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
          {hskLabel(item.hsk_level) && <span className="absolute right-4 top-4 rounded-sm border-2 border-black bg-white px-2 text-[11px] font-black text-ink">{hskLabel(item.hsk_level)}</span>}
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
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-ink/60 p-3" onClick={onClose}>
      <div className="glass animate-pop max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-sm p-5 sm:p-7 scrollbar-thin" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-black text-sea-800"><Icon n="palette" /> {t("f.custom")} · <span className="font-han text-[#C2410C]">{item.hanzi}</span></h2>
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
  );
}

export default function FlashcardsPage() {
  const { t, lang } = useLang();
  const { user, toast, navigate } = useApp();
  const [items, setItems] = useState<Item[] | null>(null);
  const [customs, setCustoms] = useState<Record<string, Custom>>({});
  const [mode, setMode] = useState<"grid" | "slide">("grid");
  const [pos, setPos] = useState(0);
  const [editing, setEditing] = useState<Item | null>(null);
  const key = user ? `chengyu:fc:${user.id}` : null;

  useEffect(() => {
    api<{ items: Item[] }>("/api/saved").then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(() => {
    if (key) setCustoms(lsGet<Record<string, Custom>>(key, {}));
  }, [key]);

  const customOf = useCallback((id: string) => customs[id] || (lang === "zh" ? DEFAULT_ZH : DEFAULT), [customs, lang]);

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

  const remove = async (i: Item) => {
    if (!window.confirm(t("f.confirmDel").replace("{w}", i.hanzi))) return;
    try {
      await api("/api/save", { json: { idiomId: i.id, save: false } });
      setItems((xs) => (xs || []).filter((x) => x.id !== i.id));
      setPos((p) => Math.max(0, Math.min(p, (items?.length || 1) - 2)));
      toast(t("toast.unsaved"), "info");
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

  const Actions = ({ i }: { i: Item }) => (
    <div className="mt-3 flex flex-wrap justify-center gap-1.5">
      <button onClick={() => setEditing(i)} className="nb-press rounded-sm bg-sea-600 px-3 py-1.5 text-xs font-bold text-ink shadow border-2 border-black"><Icon n="palette" /> {t("f.custom")}</button>
      <button onClick={() => speak(i.hanzi)} className="nb-press rounded-sm bg-white px-2.5 py-1.5 text-xs shadow border-2 border-black" aria-label="Nghe"><Icon n="volume" /></button>
      <button onClick={async () => { if (await copyText(textOf(i))) toast(t("toast.copied")); }} className="nb-press rounded-sm bg-white px-2.5 py-1.5 text-xs font-semibold text-sea-700 shadow border-2 border-black"><Icon n="copy" /> {t("f.copy")}</button>
      <button onClick={() => downloadText(`flashcard-${i.hanzi}.txt`, textOf(i))} className="nb-press rounded-sm bg-white px-2.5 py-1.5 text-xs font-semibold text-sea-700 shadow border-2 border-black"><Icon n="download" /> {t("f.download")}</button>
      <button onClick={() => remove(i)} className="nb-press rounded-sm bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 shadow border-2 border-black"><Icon n="trash" /> {t("f.delete")}</button>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-8">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <RealFish className="h-10 w-20 animate-float" body={["#FDE68A", "#D97706"]} />
        <div className="min-w-[11rem] flex-1">
          <h1 className="on-sea font-display text-3xl font-black">{t("f.title")}</h1>
          <p className="on-sea-sub text-sm">{items ? `${items.length} ${t("f.count")}` : t("common.loading")}</p>
        </div>
        {!!items?.length && (
          <>
            <div className="flex rounded-sm bg-white p-1 text-sm font-bold shadow border-2 border-black">
              {(["grid", "slide"] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={`rounded-sm px-4 py-1.5 ${mode === m ? "bg-coral text-ink" : "text-sea-700"}`}>
                  {m === "grid" ? <><Icon n="grid" /> {t("f.grid")}</> : <><Icon n="play" /> {t("f.slide")}</>}
                </button>
              ))}
            </div>
            <button onClick={() => navigate("/exercises?src=flash")} className="nb-press rounded-sm bg-sea-600 px-4 py-2 text-sm font-bold text-ink shadow border-2 border-black">
              <Icon n="star" /> {t("f.practice")}
            </button>
          </>
        )}
      </div>

      {!items ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, k) => <div key={k} className="skeleton h-72 rounded-sm" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="glass flex flex-col items-center gap-4 rounded-sm p-12 text-center">
          <Shell className="h-20 w-20 animate-float" />
          <p className="max-w-md text-sea-800">{t("f.empty")}</p>
          <button onClick={() => navigate("/dictionary")} className="nb-press rounded-sm bg-coral px-6 py-3 font-bold text-ink shadow border-2 border-black">
            <Icon n="shell" /> {t("f.goDict")}
          </button>
        </div>
      ) : mode === "grid" ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <div key={i.id} className="animate-pop">
              <FlipCard item={i} custom={customOf(String(i.id))} hint={t("f.flip")} tone={["bg-white", "bg-[#FFF0C2]", "bg-[#DCEEFF]", "bg-[#FFD3E2]"][items.indexOf(i) % 4]} />
              <Actions i={i} />
            </div>
          ))}
        </div>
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
            <button onClick={() => setPos((p) => (p - 1 + items.length) % items.length)} className="nb-press rounded-sm bg-white px-5 py-2.5 font-semibold text-sea-700 shadow border-2 border-black">← {t("f.prev")}</button>
            <span className="font-bold text-sea-700">{pos + 1} / {items.length}</span>
            <button onClick={() => setPos((p) => (p + 1) % items.length)} className="nb-press rounded-sm bg-white px-5 py-2.5 font-semibold text-sea-700 shadow border-2 border-black">{t("f.next")} →</button>
          </div>
          <Starfish className="mx-auto mt-6 h-10 w-10 animate-spin-slow" />
        </div>
      )}

      {editing && (
        <CustomizeModal item={editing} value={customOf(String(editing.id))} onClose={() => setEditing(null)} onSave={(c) => saveCustom(String(editing.id), c)} />
      )}
    </div>
  );
}
