"use client";

import { usePathname } from "next/navigation";
import { useLang, type DictKey } from "@/lib/i18n";
import { useApp } from "./AppProvider";
import Logo from "./Logo";
import UserMenu from "./UserMenu";

const LINKS: { href: string; key: DictKey; icon: string }[] = [
  { href: "/", key: "nav.home", icon: "⛵" },
  { href: "/dictionary", key: "nav.dict", icon: "🔎" },
  { href: "/polish", key: "nav.polish", icon: "✒️" },
  { href: "/exercises", key: "nav.exercise", icon: "📝" },
  { href: "/flashcards", key: "nav.flash", icon: "🗂️" },
];

/** Thanh công cụ: nền đặc (không giảm độ mờ), nổi bật trên nền biển */
export default function Navbar() {
  const pathname = usePathname();
  const { t, lang, setLang } = useLang();
  const { navigate, demo, soundOn, toggleSound, streak, user } = useApp();

  if (["/login", "/signup", "/reset-password", "/terms", "/privacy"].includes(pathname)) return null;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-50">
      <div className="border-b-2 border-amber-400/80 bg-gradient-to-r from-[#0C4A6E] via-[#0369A1] to-[#0EA5E9] shadow-[0_6px_24px_rgba(12,74,110,.45)]">
        <nav className="mx-auto flex max-w-7xl items-center gap-2 px-2 py-2 sm:gap-3 sm:px-5">
          <button onClick={() => navigate("/")} className="shrink-0" aria-label="成语之洋">
            <Logo size={42} withText />
          </button>

          <ul className="scrollbar-thin ml-auto flex items-center gap-1 overflow-x-auto sm:gap-1.5">
            {LINKS.map((l) => (
              <li key={l.href}>
                <button
                  onClick={() => navigate(l.href)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  title={t(l.key)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-bold transition sm:px-3 ${
                    isActive(l.href) ? "bg-amber-500 text-white shadow-[0_4px_14px_rgba(245,158,11,.55)]" : "text-[#F8FAFC] hover:bg-white/15"
                  }`}
                >
                  <span aria-hidden>{l.icon}</span>
                  <span className="hidden xl:inline">{t(l.key)}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user && streak && (
              <span
                title={t("streak.tip").replace("{n}", String(streak.count))}
                className="hidden items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1.5 text-sm font-black text-amber-200 ring-1 ring-amber-300/60 sm:flex"
              >
                ⛵ {streak.count}
              </span>
            )}
            <button
              onClick={toggleSound}
              aria-label={soundOn ? t("um.soundOff") : t("um.soundOn")}
              title={soundOn ? t("um.soundOff") : t("um.soundOn")}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/15 text-base ring-1 ring-white/40 hover:bg-white/25"
            >
              {soundOn ? "🔊" : "🔇"}
            </button>
            <div className="flex overflow-hidden rounded-full bg-white/15 p-0.5 text-xs font-bold text-white ring-1 ring-white/40">
              {(["vi", "zh"] as const).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 transition ${lang === l ? "bg-white text-sea-800" : "hover:bg-white/20"}`}>
                  {l === "vi" ? "VI" : "中"}
                </button>
              ))}
            </div>
            {user ? (
              <UserMenu />
            ) : (
              <button onClick={() => (window.location.href = "/login")} className="rounded-full bg-amber-500 px-3 py-2 text-sm font-bold text-white shadow">
                {t("nav.login")}
              </button>
            )}
          </div>
        </nav>
      </div>
      {demo && <div className="bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-800">{t("common.demo")}</div>}
    </header>
  );
}
