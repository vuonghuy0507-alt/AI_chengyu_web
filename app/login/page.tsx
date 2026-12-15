"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import { Bubbles, Dolphin, Fish, Logo, Starfish, WaveStrip } from "@/components/Decor";

function AuthForm() {
  const params = useSearchParams();
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState<"login" | "signup">(params.get("mode") === "signup" ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      window.location.href = "/";
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const next = params.get("next");
        window.location.href = next && next.startsWith("/") ? next : "/";
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: name || email.split("@")[0] },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) window.location.href = "/";
        else {
          setMode("login");
          setInfo(t("auth.checkMail"));
        }
      }
    } catch (err) {
      const msg = (err as Error).message || "";
      setError(
        /Invalid login/i.test(msg)
          ? "Email hoặc mật khẩu chưa đúng."
          : /Email not confirmed/i.test(msg)
            ? "Bạn chưa xác nhận email. Hãy mở hộp thư (cả mục Spam) để xác nhận."
            : /Password should be/i.test(msg)
              ? "Mật khẩu cần ít nhất 6 ký tự."
              : /already registered/i.test(msg)
                ? "Email này đã được đăng ký, hãy đăng nhập."
                : msg
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-sea-300 via-sea-500 to-sea-900 px-4 py-10">
      <Bubbles count={20} />
      <Fish className="absolute left-[8%] top-[70%] h-10 w-16 animate-float" />
      <Fish className="absolute right-[10%] top-[60%] h-8 w-12 animate-float" body="#80deea" fin="#0288d1" />
      <Starfish className="absolute bottom-8 left-[12%] h-16 w-16 animate-spin-slow" />
      <div className="absolute right-4 top-4 flex overflow-hidden rounded-full bg-white/20 p-0.5 text-xs font-bold text-white ring-1 ring-white/40">
        {(["vi", "zh"] as const).map((l) => (
          <button key={l} onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 ${lang === l ? "bg-white text-sea-700" : ""}`}>
            {l === "vi" ? "VI" : "中"}
          </button>
        ))}
      </div>

      <div className="glass animate-pop relative z-10 w-full max-w-md rounded-[2rem] p-7 sm:p-9">
        <div className="mx-auto mb-4 w-fit rounded-2xl bg-gradient-to-r from-sea-600 to-cyan-500 px-4 py-2 shadow-lg">
          <Logo />
        </div>
        <h1 className="text-center font-display text-3xl font-black text-sea-900">{t("auth.welcome")}</h1>
        <p className="mt-1 text-center text-sm text-sea-700">{t("auth.sub")}</p>

        <div className="mt-6 grid grid-cols-2 rounded-full bg-sea-100 p-1 text-sm font-bold">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(null); setInfo(null); }}
              className={`rounded-full py-2 transition ${mode === m ? "bg-white text-coral shadow" : "text-sea-700"}`}
            >
              {t(m === "login" ? "auth.login" : "auth.signup")}
            </button>
          ))}
        </div>

        {!supabase && <p className="mt-4 rounded-xl bg-amber-100 p-3 text-sm text-amber-800">{t("common.demo")}</p>}

        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === "signup" && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-sea-800">{t("auth.name")}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-sea-200 bg-white/90 px-4 py-3 outline-none focus:border-sea-500 focus:ring-4 focus:ring-sea-200" placeholder="Tiểu Ngư" />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-sea-800">{t("auth.email")}</span>
            <input type="email" required={!!supabase} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="w-full rounded-xl border border-sea-200 bg-white/90 px-4 py-3 outline-none focus:border-sea-500 focus:ring-4 focus:ring-sea-200" placeholder="ban@email.com" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-sea-800">{t("auth.password")}</span>
            <input type="password" required={!!supabase} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} className="w-full rounded-xl border border-sea-200 bg-white/90 px-4 py-3 outline-none focus:border-sea-500 focus:ring-4 focus:ring-sea-200" placeholder="••••••" />
          </label>
          {error && <p className="animate-shake rounded-xl bg-red-50 p-3 text-sm text-red-600">🦀 {error}</p>}
          {info && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">🐬 {info}</p>}
          <button
            type="submit"
            disabled={busy}
            className="wave-hover w-full rounded-full bg-gradient-to-r from-coral to-coral-dark py-3.5 text-base font-bold text-white shadow-lg disabled:opacity-60"
          >
            {busy ? t("auth.loading") : t(mode === "login" ? "auth.login" : "auth.signup")}
          </button>
        </form>
        <Dolphin className="absolute -right-6 -top-10 h-20 w-28 animate-bob" />
      </div>
      <WaveStrip className="bottom-0" fill="rgba(255,255,255,.2)" height={50} duration={12} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
