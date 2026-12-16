"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { PRIVACY, TERMS } from "@/lib/legal/content";

export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { lang, setLang, t } = useLang();
  const doc = (kind === "terms" ? TERMS : PRIVACY)[lang];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="glass rounded-sm p-6 sm:p-10">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Link href="/" className="nb-press rounded-sm bg-white px-4 py-2 text-sm font-semibold text-sea-700 shadow border-2 border-black">← {t("legal.back")}</Link>
          <div className="ml-auto flex rounded-sm border-2 border-black bg-white text-xs font-black shadow-[2px_2px_0_#000]">
            {(["vi", "zh"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={`min-h-9 px-3 ${l === "zh" ? "border-l-2 border-black" : ""} ${lang === l ? "bg-buoy text-ink" : "text-ink hover:bg-secondary"}`}>
                {l === "vi" ? "VI" : "中"}
              </button>
            ))}
          </div>
        </div>
        <h1 className="font-display text-3xl font-black text-sea-900">{doc.title}</h1>
        <p className="mt-1 text-sm text-deep">{doc.updated}</p>
        <p className="mt-4 leading-relaxed text-sea-900">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="mt-6">
            <h2 className="mb-2 text-lg font-black text-sea-800">{s.h}</h2>
            <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-sea-900">
              {s.p.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-8 text-sm text-deep">
          <Link href={kind === "terms" ? "/privacy" : "/terms"} className="font-semibold underline">
            {kind === "terms" ? PRIVACY[lang].title : TERMS[lang].title} →
          </Link>
        </p>
      </div>
    </div>
  );
}
