"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import Logo from "@/components/Logo";

/** Đặt mật khẩu mới (mở từ link trong email "Quên mật khẩu") */
export default function ResetPasswordPage() {
  const { t } = useLang();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return setMsg({ ok: false, text: t("auth.pwMismatch") });
    const sb = createClient();
    if (!sb) return;
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg({ ok: false, text: /session/i.test(error.message) ? t("auth.linkExpired") : error.message });
    else {
      setMsg({ ok: true, text: t("auth.pwChanged") });
      setTimeout(() => (window.location.href = "/"), 1500);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="glass w-full max-w-sm space-y-3 rounded-[2rem] p-8">
        <div className="mx-auto w-fit">
          <Logo size={56} />
        </div>
        <h1 className="text-center text-2xl font-black text-sea-900">{t("auth.newPw")}</h1>
        <input type="password" minLength={6} required value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t("auth.password")} className="w-full rounded-xl border border-sea-200 px-4 py-3" />
        <input type="password" minLength={6} required value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder={t("auth.pwAgain")} className="w-full rounded-xl border border-sea-200 px-4 py-3" />
        {msg && <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
        <button disabled={busy} className="w-full rounded-full bg-amber-500 py-3 font-black text-white disabled:opacity-60">{t("auth.savePw")}</button>
      </form>
    </div>
  );
}
