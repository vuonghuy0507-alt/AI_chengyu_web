"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import Logo from "@/components/Logo";
import FishingStage from "@/components/ocean/FishingStage";

type Mode = "login" | "signup" | "forgot";
const COOLDOWN = 60;

function AuthForm() {
  const params = useSearchParams();
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [canResend, setCanResend] = useState(false);
  const supabase = createClient();
  const google = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
  };

  const friendly = (msg: string) =>
    /Invalid login/i.test(msg)
      ? t("auth.errInvalid")
      : /Email not confirmed/i.test(msg)
        ? t("auth.errNotConfirmed")
        : /Password should be/i.test(msg)
          ? t("auth.errPassword")
          : /already registered/i.test(msg)
            ? t("auth.errExists")
            : /rate limit|seconds|too many/i.test(msg)
              ? t("auth.errRate")
              : msg;

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return void (window.location.href = "/");
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (/Email not confirmed/i.test(error.message)) setCanResend(true);
          throw error;
        }
        const next = params.get("next");
        window.location.href = next && next.startsWith("/") ? next : "/";
      } else if (mode === "signup") {
        if (!agree) throw new Error(t("auth.needAgree"));
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name || email.split("@")[0] }, emailRedirectTo: `${origin}/auth/callback` },
        });
        if (error) throw error;
        if (data.session) window.location.href = "/";
        else {
          setMode("login");
          setInfo(t("auth.checkMail"));
          setCanResend(true);
          setCooldown(COOLDOWN);
        }
      } else {
        // Quên mật khẩu: gửi email đặt lại (không chặn giao diện, có đếm ngược)
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/reset-password` });
        if (error) throw error;
        setInfo(t("auth.resetSent"));
        setCooldown(COOLDOWN);
      }
    } catch (err) {
      setError(friendly((err as Error).message || ""));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!supabase || cooldown > 0 || !email) return;
    setError(null);
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${origin}/auth/callback` } });
    if (error) setError(friendly(error.message));
    else {
      setInfo(t("auth.resent"));
      setCooldown(COOLDOWN);
    }
  };

  const signInGoogle = async () => {
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } });
  };

  const input = "w-full rounded-xl border border-sea-200 bg-white/95 px-4 py-3 text-sea-900 outline-none focus:border-sea-500 focus:ring-4 focus:ring-sea-200";

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute bottom-[14%] left-[3%] hidden w-[34vw] max-w-[520px] lg:block">
        <FishingStage pose="wait" />
      </div>
      <div className="absolute right-4 top-4 flex overflow-hidden rounded-full bg-white/25 p-0.5 text-xs font-bold text-white ring-1 ring-white/40">
        {(["vi", "zh"] as const).map((l) => (
          <button key={l} onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 ${lang === l ? "bg-white text-sea-700" : ""}`}>
            {l === "vi" ? "VI" : "中"}
          </button>
        ))}
      </div>

      <div className="glass animate-pop relative z-10 w-full max-w-md rounded-[2rem] p-7 sm:ml-[30vw] sm:p-9 lg:ml-[30vw]">
        <div className="mx-auto mb-4 w-fit">
          <Logo size={64} />
        </div>
        <h1 className="text-center font-display text-3xl font-black text-sea-900">{t("auth.welcome")}</h1>
        <p className="mt-1 text-center text-sm text-sea-700">{t("auth.sub")}</p>

        {mode !== "forgot" && (
          <div className="mt-6 grid grid-cols-2 rounded-full bg-sea-100 p-1 text-sm font-bold">
            {(["login", "signup"] as const).map((m) => (
              <button key={m} onClick={() => switchMode(m)} className={`rounded-full py-2 transition ${mode === m ? "bg-white text-amber-600 shadow" : "text-sea-700"}`}>
                {t(m === "login" ? "auth.login" : "auth.signup")}
              </button>
            ))}
          </div>
        )}
        {mode === "forgot" && (
          <div className="mt-6">
            <h2 className="font-black text-sea-800">{t("auth.forgotTitle")}</h2>
            <p className="text-sm text-sea-700">{t("auth.forgotSub")}</p>
          </div>
        )}

        {!supabase && <p className="mt-4 rounded-xl bg-amber-100 p-3 text-sm text-amber-800">{t("common.demo")}</p>}

        {google && mode !== "forgot" && (
          <>
            <button onClick={signInGoogle} className="mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-white py-3 font-semibold text-slate-700 shadow ring-1 ring-slate-200 hover:bg-slate-50">
              <svg viewBox="0 0 48 48" className="h-5 w-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              {t("auth.google")}
            </button>
            <div className="my-4 flex items-center gap-3 text-xs text-sea-600"><span className="h-px flex-1 bg-sea-200" />{t("auth.or")}<span className="h-px flex-1 bg-sea-200" /></div>
          </>
        )}
        {/* TODO: Đăng nhập Facebook / số điện thoại (OTP) — cần Facebook App và nhà cung cấp SMS trong Supabase */}

        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === "signup" && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-sea-800">{t("auth.name")}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className={input} />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-sea-800">{t("auth.email")}</span>
            <input type="email" required={!!supabase} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={input} placeholder="ban@email.com" />
          </label>
          {mode !== "forgot" && (
            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-semibold text-sea-800">
                {t("auth.password")}
                {mode === "login" && (
                  <button type="button" onClick={() => switchMode("forgot")} className="font-semibold text-sea-600 underline">
                    {t("auth.forgot")}
                  </button>
                )}
              </span>
              <input type="password" required={!!supabase} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} className={input} placeholder="••••••" />
            </label>
          )}
          {mode === "signup" && (
            <label className="flex items-start gap-2 text-xs text-sea-800">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-500" />
              <span>
                {t("consent.agree1")} <Link href="/terms" target="_blank" className="font-bold underline">{t("legal.terms")}</Link> {t("consent.and")}{" "}
                <Link href="/privacy" target="_blank" className="font-bold underline">{t("legal.privacy")}</Link>.
              </span>
            </label>
          )}
          {error && <p className="animate-shake rounded-xl bg-red-50 p-3 text-sm text-red-600">⚠️ {error}</p>}
          {info && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">✓ {info}</p>}
          <button
            type="submit"
            disabled={busy || (mode === "forgot" && cooldown > 0)}
            className="wave-hover w-full rounded-full bg-amber-500 py-3.5 text-base font-black text-white shadow-lg hover:bg-amber-600 disabled:opacity-60"
          >
            {busy
              ? t("auth.loading")
              : mode === "forgot"
                ? cooldown > 0
                  ? `${t("auth.sendAgainIn")} ${cooldown}s`
                  : t("auth.sendReset")
                : t(mode === "login" ? "auth.login" : "auth.signup")}
          </button>
          {canResend && mode === "login" && (
            <button type="button" onClick={resend} disabled={cooldown > 0 || !email} className="w-full text-center text-sm font-semibold text-sea-700 underline disabled:no-underline disabled:opacity-60">
              {cooldown > 0 ? `${t("auth.sendAgainIn")} ${cooldown}s` : t("auth.resend")}
            </button>
          )}
          {mode === "forgot" && (
            <button type="button" onClick={() => switchMode("login")} className="w-full text-center text-sm font-semibold text-sea-700 underline">
              ← {t("auth.backLogin")}
            </button>
          )}
        </form>
        <p className="mt-6 text-center text-xs text-sea-600">
          <Link href="/terms" className="underline">{t("legal.terms")}</Link> · <Link href="/privacy" className="underline">{t("legal.privacy")}</Link>
        </p>
      </div>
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
