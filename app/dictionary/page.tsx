"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { api } from "@/lib/client";
import { hskLabel, type IdiomLite } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { Starfish } from "@/components/Decor";
import SearchBox from "@/components/dict/SearchBox";
import IdiomDetail from "@/components/dict/IdiomDetail";

function ResultGrid({ q, onOpen }: { q: string; onOpen: (i: IdiomLite) => void }) {
  const { t } = useLang();
  const [items, setItems] = useState<IdiomLite[] | null>(null);
  useEffect(() => {
    setItems(null);
    api<{ results: IdiomLite[] }>(`/api/search?q=${encodeURIComponent(q)}&limit=24`)
      .then((r) => setItems(r.results))
      .catch(() => setItems([]));
  }, [q]);

  return (
    <section>
      <h2 className="on-sea mb-4 flex items-center gap-2 text-lg font-black">
        <Starfish className="h-7 w-7" /> {q ? `${t("dict.results")}: “${q}”` : t("dict.popular")}
      </h2>
      {!items ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-36 rounded-3xl" />)}
        </div>
      ) : items.length === 0 ? (
        q ? <AiFallback q={q} /> : <p className="glass rounded-3xl p-8 text-center text-sea-700">{t("dict.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => {
            const hsk = hskLabel(it.hsk_level);
            return (
              <button key={it.id} onClick={() => onOpen(it)} className="water-card wave-hover group relative overflow-hidden rounded-3xl p-5 text-left">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-han text-3xl font-black tracking-widest text-sea-900 group-hover:text-coral">{it.hanzi}</p>
                  {hsk && <span className="rounded-lg bg-sea-100 px-2 py-0.5 text-[11px] font-bold text-sea-700">{hsk}</span>}
                </div>
                <p className="mt-1 font-semibold text-sea-600">{it.pinyin}</p>
                <p className="mt-2 line-clamp-2 text-sm text-sea-800/80">{it.meaning_vn || it.meaning_cn}</p>
                <span className="absolute bottom-3 right-4 text-coral opacity-0 transition group-hover:opacity-100">→</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Thành ngữ AI đoán nhưng chưa có trong kho -> AI xác minh + thêm vào kho (Lazy Enrichment) rồi mở */
function useCreateIdiom() {
  const { toast, openChat } = useApp();
  const { t } = useLang();
  const router = useRouter();
  const [creating, setCreating] = useState<string | null>(null);
  const create = async (g: { hanzi: string; pinyin?: string }) => {
    if (creating) return;
    setCreating(g.hanzi);
    toast(t("dict.creating"), "info");
    try {
      const r = await api<{ id: string | null }>("/api/idiom/create", { json: { hanzi: g.hanzi } });
      if (r.id) router.push(`/dictionary?id=${encodeURIComponent(r.id)}`);
    } catch (e) {
      toast((e as Error).message, "error");
      openChat(`${t("dict.askChat")} ${g.hanzi}`);
    } finally {
      setCreating(null);
    }
  };
  return { create, creating };
}

interface Guess {
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
}

function AiFallback({ q }: { q: string }) {
  const { t } = useLang();
  const { create, creating } = useCreateIdiom();
  const [st, setSt] = useState<{ loading: boolean; guesses: Guess[]; items: IdiomLite[] }>({ loading: true, guesses: [], items: [] });
  const router = useRouter();
  useEffect(() => {
    setSt({ loading: true, guesses: [], items: [] });
    api<{ items: IdiomLite[]; guesses: Guess[] }>("/api/suggest", { json: { q } })
      .then((r) => setSt({ loading: false, guesses: r.guesses, items: r.items }))
      .catch(() => setSt({ loading: false, guesses: [], items: [] }));
  }, [q]);
  if (st.loading) return <p className="glass rounded-3xl p-6 text-center text-sm font-semibold text-ai">✨ {t("dict.aiGuessing")}</p>;
  if (!st.items.length && !st.guesses.length) return <p className="glass rounded-3xl p-8 text-center text-sea-700">{t("search.none")}</p>;
  return (
    <div className="glass rounded-3xl p-5">
      <p className="mb-3 text-sm font-bold text-ai">✨ {t("search.ai")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {st.items.map((it) => (
          <button key={it.id} onClick={() => router.push(`/dictionary?id=${encodeURIComponent(it.id)}`)} className="water-card wave-hover rounded-2xl p-4 text-left">
            <p className="font-han text-2xl font-black text-sea-900">{it.hanzi}</p>
            <p className="text-sm font-semibold text-sea-600">{it.pinyin}</p>
          </button>
        ))}
        {st.guesses.map((g) => (
          <button key={g.hanzi} onClick={() => create(g)} disabled={!!creating} className="water-card wave-hover rounded-2xl p-4 text-left disabled:opacity-60">
            <p className="font-han text-2xl font-black text-sea-900">{g.hanzi}</p>
            <p className="text-sm font-semibold text-sea-600">{g.pinyin}</p>
            <p className="mt-1 text-xs text-sea-800/80">{g.meaning_vn}</p>
            <p className="mt-2 text-xs font-bold text-ai">{creating === g.hanzi ? "…" : `＋ ${t("dict.addToDb")}`}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function DictionaryInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { create } = useCreateIdiom();
  const id = params.get("id");
  const q = params.get("q") || "";

  const openId = (newId: string) => {
    router.push(`/dictionary?id=${encodeURIComponent(newId)}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <section className="relative z-30 pb-10 pt-8">
        <div className="relative mx-auto max-w-3xl px-4">
          <SearchBox
            initial={id ? "" : q}
            autoFocus={!id}
            onSubmit={(text) => router.push(text ? `/dictionary?q=${encodeURIComponent(text)}` : "/dictionary")}
            onPick={(item) => {
              if ("id" in item) openId(String(item.id));
              else create(item);
            }}
          />
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-28">
        {id ? (
          <IdiomDetail
            id={id}
            onNavigate={(hanzi, linkId) =>
              linkId ? openId(linkId) : router.push(`/dictionary?q=${encodeURIComponent(hanzi)}`)
            }
          />
        ) : (
          <ResultGrid q={q} onOpen={(i) => openId(String(i.id))} />
        )}
      </div>
    </div>
  );
}

export default function DictionaryPage() {
  return (
    <Suspense fallback={<div className="skeleton m-8 h-40 rounded-3xl" />}>
      <DictionaryInner />
    </Suspense>
  );
}
