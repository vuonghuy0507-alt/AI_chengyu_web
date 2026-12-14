"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { api } from "@/lib/client";
import { hskLabel, type IdiomLite } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { Bubbles, Fish, Starfish, WaveStrip } from "@/components/Decor";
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
      <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-sea-800">
        <Starfish className="h-7 w-7" /> {q ? `${t("dict.results")}: “${q}”` : t("dict.popular")}
      </h2>
      {!items ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-36 rounded-3xl" />)}
        </div>
      ) : items.length === 0 ? (
        <p className="glass rounded-3xl p-8 text-center text-sea-700">{q ? t("search.none") : t("dict.empty")}</p>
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

function DictionaryInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { openChat } = useApp();
  const id = params.get("id");
  const q = params.get("q") || "";

  const openId = (newId: string) => {
    router.push(`/dictionary?id=${encodeURIComponent(newId)}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <section className="relative z-30 bg-gradient-to-b from-sea-200 via-sea-100 to-transparent pb-10 pt-8">
        <Bubbles count={10} />
        <Fish className="animate-float absolute right-[6%] top-6 hidden h-10 w-16 md:block" body="#ffca28" />
        <div className="relative mx-auto max-w-3xl px-4">
          <SearchBox
            initial={id ? "" : q}
            autoFocus={!id}
            onSubmit={(text) => router.push(text ? `/dictionary?q=${encodeURIComponent(text)}` : "/dictionary")}
            onPick={(item) => {
              if ("id" in item) openId(String(item.id));
              else openChat(`Giải thích giúp mình thành ngữ ${item.hanzi} (${item.pinyin}): nghĩa, sắc thái, điển tích và ví dụ`);
            }}
          />
        </div>
        <WaveStrip className="bottom-0" fill="rgba(255,255,255,.6)" height={18} duration={18} />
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
