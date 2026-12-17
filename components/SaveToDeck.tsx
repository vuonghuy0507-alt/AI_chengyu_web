"use client";

import { useEffect, useState } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { api } from "@/lib/client";
import { useApp } from "./AppProvider";
import { Icon } from "./pixel/Pixel";
import Portal from "./Portal";

export interface DeckInfo {
  id: string;
  name: string;
  isDefault: boolean;
  topic?: string;
  count: number;
}

export const deckName = (d: { name: string; isDefault?: boolean }, t: (k: DictKey) => string) => (d.isDefault ? t("deck.default") : d.name);

/**
 * Hộp "Bạn muốn lưu vào bộ thẻ nào / tạo bộ thẻ mới" — mở ra khi bấm lưu một thành ngữ.
 * Tick / bỏ tick lưu ngay; onSavedChange báo thành ngữ còn nằm trong ít nhất 1 bộ hay không.
 */
export default function SaveToDeck({ idiomId, hanzi, onClose, onSavedChange }: { idiomId: string; hanzi: string; onClose: () => void; onSavedChange?: (saved: boolean) => void }) {
  const { t } = useLang();
  const { toast } = useApp();
  const [decks, setDecks] = useState<DeckInfo[] | null>(null);
  const [inDecks, setIn] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<{ decks: DeckInfo[]; in: string[] }>(`/api/decks?of=${encodeURIComponent(idiomId)}`)
      .then((r) => {
        setDecks(r.decks);
        setIn(r.in);
      })
      .catch(() => {
        setDecks([]);
        toast(t("toast.error"), "error");
      });
  }, [idiomId, t, toast]);

  const toggle = async (d: DeckInfo) => {
    const on = !inDecks.includes(d.id);
    setBusy(d.id);
    try {
      await api("/api/decks", { json: { action: on ? "add" : "remove", deckId: d.id, idiomId } });
      const next = on ? [...inDecks, d.id] : inDecks.filter((x) => x !== d.id);
      setIn(next);
      onSavedChange?.(next.length > 0);
      toast(on ? `${t("deck.addedTo")} ${deckName(d, t)}` : t("toast.unsaved"), on ? "success" : "info");
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setBusy(null);
    }
  };

  const create = async () => {
    const n = name.trim();
    if (!n) return;
    setBusy("new");
    try {
      const r = await api<{ deck: { id: string; name: string } }>("/api/decks", { json: { action: "create", name: n, idiomId } });
      setDecks((ds) => [...(ds || []), { id: r.deck.id, name: r.deck.name, isDefault: false, count: 1 }]);
      setIn((x) => [...x, r.deck.id]);
      setName("");
      onSavedChange?.(true);
      toast(`${t("deck.addedTo")} ${r.deck.name}`);
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/80 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="animate-pop w-full max-w-md rounded-sm border-3 border-black bg-sand p-5 shadow-[6px_6px_0_#000] sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-black leading-snug text-ink">{t("deck.saveTitle")}</h3>
            <p className="font-han mt-1 text-2xl font-bold text-ink">{hanzi}</p>
          </div>
          <button onClick={onClose} aria-label={t("common.close")} className="nb-press grid h-10 w-10 shrink-0 place-items-center rounded-sm border-2 border-black bg-white text-ink shadow-[2px_2px_0_#000]">
            <Icon n="close" />
          </button>
        </div>

        <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1 scrollbar-thin">
          {decks === null
            ? Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-12 rounded-sm" />)
            : decks.map((d) => {
                const on = inDecks.includes(d.id);
                return (
                  <button
                    key={d.id}
                    disabled={busy !== null}
                    onClick={() => toggle(d)}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-sm border-2 border-black px-3 py-2 text-left font-bold text-ink ${on ? "bg-buoy" : "bg-white hover:bg-secondary"} disabled:opacity-60`}
                  >
                    <span className={`grid h-6 w-6 shrink-0 place-items-center border-2 border-black ${on ? "bg-kelp" : "bg-white"}`}>{on && <Icon n="check" />}</span>
                    <span className="flex-1 truncate">{deckName(d, t)}</span>
                    <span className="text-xs font-semibold text-ink/70">{d.count + (on && !d.count ? 1 : 0)}</span>
                  </button>
                );
              })}
        </div>

        <div className="mt-4 border-t-2 border-black pt-4">
          <p className="mb-2 text-sm font-black text-ink">{t("deck.new")}</p>
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
              placeholder={t("deck.namePh")}
              maxLength={60}
              className="min-h-11 min-w-0 flex-1 rounded-sm border-2 border-black bg-white px-3 text-ink outline-none focus:border-primary"
            />
            <button onClick={create} disabled={!name.trim() || busy !== null} className="nb-press min-h-11 shrink-0 rounded-sm border-2 border-black bg-coral px-4 font-black text-ink shadow-[3px_3px_0_#000] disabled:opacity-50">
              <Icon n="plus" /> {t("deck.create")}
            </button>
          </div>
        </div>
      </div>
    </div>
    </Portal>
  );
}
