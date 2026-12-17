"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { lsGet, lsSet } from "@/lib/client";
import { LEGAL_VERSION } from "@/lib/legal/content";

import { Icon } from "@/components/pixel/Pixel";
/** Hộp đồng ý Điều khoản & Chính sách bảo mật — chỉ hiện ở trang đăng nhập/đăng ký, một lần duy nhất trên mỗi trình duyệt (lưu theo phiên bản điều khoản) */
export default function ConsentGate({ enabled }: { enabled: boolean }) {
  const { t } = useLang();
  const [need, setNeed] = useState(false);
  const [agree, setAgree] = useState(false);
  useEffect(() => {
    setNeed(lsGet<string | null>("chengyu:consent", null) !== LEGAL_VERSION);
  }, []);
  if (!enabled || !need) return null;
  return (
    <div className="fixed inset-0 z-[170] flex items-center justify-center bg-ink/70 p-4" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="animate-pop w-full max-w-lg rounded-sm border-3 border-black bg-white p-6 shadow-[6px_6px_0_#000] sm:p-8">
        <p className="inline-grid h-14 w-14 place-items-center rounded-sm border-3 border-black bg-buoy text-3xl text-ink shadow-[3px_3px_0_#000]"><Icon n="anchor" /></p>
        <h2 id="consent-title" className="mt-2 font-display text-2xl font-black text-sea-900">{t("consent.title")}</h2>
        <p className="mt-2 text-sea-800">{t("consent.body")}</p>
        <ul className="mt-3 space-y-1 text-sm text-sea-700">
          <li>• {t("consent.p1")}</li>
          <li>• {t("consent.p2")}</li>
          <li>• {t("consent.p3")}</li>
        </ul>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-sm border-2 border-black bg-sand p-3 text-sm text-ink">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#FF6B35]" />
          <span>
            {t("consent.agree1")}{" "}
            <Link href="/terms" target="_blank" className="font-bold text-sea-700 underline">{t("legal.terms")}</Link> {t("consent.and")}{" "}
            <Link href="/privacy" target="_blank" className="font-bold text-sea-700 underline">{t("legal.privacy")}</Link>.
          </span>
        </label>
        <button
          disabled={!agree}
          onClick={() => {
            lsSet("chengyu:consent", LEGAL_VERSION);
            setNeed(false);
          }}
          className="nb-press mt-5 w-full rounded-sm border-3 border-black bg-coral py-3.5 font-black text-ink shadow-[4px_4px_0_#000] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t("consent.accept")}
        </button>
      </div>
    </div>
  );
}
