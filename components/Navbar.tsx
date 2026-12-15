"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";
import { Bubbles, Logo, WaveStrip } from "./Decor";

const LINKS: { href: string; key: DictKey; icon: string }[] = [
  { href: "/", key: "nav.home", icon: "🏝️" },
  { href: "/dictionary", key: "nav.dict", icon: "🐚" },
  { href: "/polish", key: "nav.polish", icon: "🪸" },
  { href: "/exercises", key: "nav.exercise", icon: "⭐" },
  { href: "/flashcards", key: "nav.flash", icon: "🐬" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { t, lang, setLang } = useLang();
  const { user, navigate, demo } = useApp();
  const [menu, setMenu] = useState(false);

  if (pathname === "/login" || pathname === "/signup") return null;

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const logout = async () => {
    const sb = createClient();
    if (sb) await sb.auth.signOut();
    window.location.href = "/login";
  };

  return (
    <header className="sticky top-0 z-50">
      <div className="relative bg-gradient-to-r from-sea-600 via-sea-500 to-cyan-400 shadow-lg">
        <Bubbles count={8} className="opacity-70" />
        <nav className="relative mx-auto flex max-w-7xl items-center gap-2 px-2 py-2.5 sm:gap-3 sm:px-5">
          <button onClick={() => navigate("/")} className="shrink-0" aria-label="成语之洋">
            <Logo />
          </button>

          <ul className="scrollbar-thin ml-auto flex items-center gap-1 overflow-x-auto sm:gap-1.5">
            {LINKS.map((l) => (
              <li key={l.href}>
                <button
                  onClick={() => navigate(l.href)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={`wave-hover flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-semibold transition sm:px-3 ${
                    isActive(l.href)
                      ? "bg-coral text-white shadow-[0_4px_14px_rgba(255,112,67,.55)]"
                      : "text-white hover:bg-white/20"
                  }`}
                >
                  <span aria-hidden title={t(l.key)}>{l.icon}</span>
                  <span className="hidden xl:inline">{t(l.key)}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex overflow-hidden rounded-full bg-white/20 p-0.5 text-xs font-bold text-white ring-1 ring-white/40">
              {(["vi", "zh"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`rounded-full px-2.5 py-1 transition ${lang === l ? "bg-white text-sea-700" : "hover:bg-white/20"}`}
                >
                  {l === "vi" ? "VI" : "中"}
                </button>
              ))}
            </div>

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setMenu((m) => !m)}
                  className="wave-hover flex items-center gap-2 rounded-full bg-white/20 py-1 pl-1 pr-3 text-sm font-semibold text-white ring-1 ring-white/40"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-coral to-amber-400 text-sm font-black uppercase shadow">
                    {user.name.slice(0, 1)}
                  </span>
                  <span className="hidden max-w-28 truncate lg:inline">{user.name}</span>
                </button>
                {menu && (
                  <div className="glass animate-pop absolute right-0 mt-2 w-56 rounded-2xl p-3 text-sea-900" onMouseLeave={() => setMenu(false)}>
                    <p className="text-xs text-sea-700">{t("nav.hello")},</p>
                    <p className="truncate font-bold">{user.name}</p>
                    <p className="mb-3 truncate text-xs text-sea-700/80">{user.email}</p>
                    {!demo && (
                      <button onClick={logout} className="w-full rounded-xl bg-coral px-3 py-2 text-sm font-semibold text-white hover:bg-coral-dark">
                        {t("nav.logout")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button onClick={() => (window.location.href = "/login")} className="rounded-full bg-coral px-3 py-2 text-sm font-semibold text-white shadow">
                {t("nav.login")}
              </button>
            )}
          </div>
        </nav>
      </div>
      <WaveStrip className="-bottom-[14px]" fill="#29b6f6" height={16} duration={20} flip />
      {demo && (
        <div className="bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-800">{t("common.demo")}</div>
      )}
    </header>
  );
}
