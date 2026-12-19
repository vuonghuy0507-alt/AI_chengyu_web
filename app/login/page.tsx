"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import Logo from "@/components/Logo";
import FishingStage from "@/components/ocean/FishingStage";

import { Icon } from "@/components/pixel/Pixel";
type Mode = "login" | "signup" | "forgot";
const COOLDOWN = 60;

function AuthForm() {
  const params = useSearchParams();
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : params.get("mode") === "forgot" ? "forgot" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(params.get("expired") ? t("auth.linkExpiredLogin") : null);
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
        // Tạo tài khoản phía server (không cần chờ email xác nhận), rồi đăng nhập luôn
        const r = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        });
        const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (r.ok && j.ok) {
          const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
          if (error) throw error;
          window.location.href = "/";
          return;
        }
        if (j.error === "EXISTS") throw new Error(t("auth.errExists"));
        if (j.error === "WEAK_PASSWORD") throw new Error(t("auth.errPassword"));
        if (j.error === "INVALID_EMAIL") throw new Error(t("auth.errEmail"));
        if (j.error === "RATE") throw new Error(t("auth.errRate"));
        // Dự phòng (máy chủ chưa có khóa quản trị): cách cũ của Supabase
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
        const r = await fetch("/api/auth/recover", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, lang }),
        });
        const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (j.error === "RATE") throw new Error(t("auth.errRate"));
        if (j.error === "INVALID_EMAIL") throw new Error(t("auth.errEmail"));
        if (!r.ok) throw new Error(t("auth.errGeneric"));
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

  const input = "w-full rounded-sm border-2 border-black bg-white px-4 py-3 text-sea-900 outline-none focus:border-sea-500 focus:border-primary focus:shadow-[3px_3px_0_#1E90FF]";

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      {/* Bác ngư dân cố định trên mặt nước (62% màn hình, trùng mặt biển của nền) — không trôi khi cuộn, không bắt chuột */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-[2%] z-0 hidden w-[min(520px,36vw)] select-none lg:block"
        style={{ top: "62vh", transform: "translateY(-77%)" }}
      >
        <FishingStage pose="wait" />
      </div>
      <div className="absolute right-4 top-4 z-20 flex rounded-sm border-2 border-black bg-white text-xs font-black shadow-[2px_2px_0_#000]">
        {(["vi", "zh"] as const).map((l) => (
          <button key={l} onClick={() => setLang(l)} className={`min-h-9 px-3 ${l === "zh" ? "border-l-2 border-black" : ""} ${lang === l ? "bg-buoy text-ink" : "text-ink hover:bg-secondary"}`}>
            {l === "vi" ? "VI" : "中"}
          </button>
        ))}
      </div>

      <div className="glass animate-pop relative z-10 w-full max-w-md rounded-sm p-7 sm:ml-[30vw] sm:p-9 lg:ml-[30vw]">
        <div className="mx-auto mb-4 w-fit">
          <Logo size={64} />
        </div>
        <h1 className="text-center font-display text-3xl font-black text-sea-900">{t("auth.welcome")}</h1>
        <p className="mt-1 text-center text-sm text-sea-700">{t("auth.sub")}</p>

        {mode !== "forgot" && (
          <div className="mt-6 grid grid-cols-2 rounded-sm border-2 border-black bg-white text-sm font-black">
            {(["login", "signup"] as const).map((m) => (
              <button key={m} onClick={() => switchMode(m)} className={`min-h-11 py-2 ${m === "signup" ? "border-l-2 border-black" : ""} ${mode === m ? "bg-coral text-ink" : "text-ink hover:bg-secondary"}`}>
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

        {!supabase && <p className="mt-4 rounded-sm border-2 border-black bg-buoy p-3 text-sm font-semibold text-ink">{t("common.demo")}</p>}

        {google && mode !== "forgot" && (
          <>
            <button onClick={signInGoogle} className="nb-press mt-5 flex min-h-11 w-full items-center justify-center gap-3 rounded-sm border-3 border-black bg-white py-3 font-bold text-ink shadow-[3px_3px_0_#000]">
              <svg viewBox="0 0 48 48" className="h-5 w-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              {t("auth.google")}
            </button>
            <div className="my-4 flex items-center gap-3 text-xs text-deep"><span className="h-0.5 flex-1 bg-black" />{t("auth.or")}<span className="h-0.5 flex-1 bg-black" /></div>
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
                  <button type="button" onClick={() => switchMode("forgot")} className="font-semibold text-deep underline">
                    {t("auth.forgot")}
                  </button>
                )}
              </span>
              <input type="password" required={!!supabase} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} className={input} placeholder="••••••" />
            </label>
          )}
          {mode === "signup" && (
            <label className="flex items-start gap-2 text-xs text-sea-800">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#FF6B35]" />
              <span>
                {t("consent.agree1")} <Link href="/terms" target="_blank" className="font-bold underline">{t("legal.terms")}</Link> {t("consent.and")}{" "}
                <Link href="/privacy" target="_blank" className="font-bold underline">{t("legal.privacy")}</Link>.
              </span>
            </label>
          )}
          {error && <p className="animate-shake rounded-sm border-2 border-black bg-reef p-3 text-sm font-semibold text-ink"><Icon n="warning" /> {error}</p>}
          {info && <p className="rounded-sm border-2 border-black bg-kelp p-3 text-sm font-semibold text-ink"><Icon n="check" /> {info}</p>}
          <button
            type="submit"
            disabled={busy || (mode === "forgot" && cooldown > 0)}
            className="nb-press w-full rounded-sm border-3 border-black bg-coral py-3.5 text-base font-black text-ink shadow-[4px_4px_0_#000] disabled:opacity-60"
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
        <p className="mt-6 text-center text-xs text-deep">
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
