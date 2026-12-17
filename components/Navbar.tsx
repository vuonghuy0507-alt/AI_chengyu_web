"use client";

import { usePathname } from "next/navigation";
import { useLang, type DictKey } from "@/lib/i18n";
import { useApp } from "./AppProvider";
import Logo from "./Logo";
import UserMenu from "./UserMenu";
import { Icon, type IconName } from "@/components/pixel/Pixel";

const LINKS: { href: string; key: DictKey; icon: IconName }[] = [
  { href: "/", key: "nav.home", icon: "sail" },
  { href: "/dictionary", key: "nav.dict", icon: "search" },
  { href: "/polish", key: "nav.polish", icon: "pen" },
  { href: "/exercises", key: "nav.exercise", icon: "notes" },
  { href: "/flashcards", key: "nav.flash", icon: "cards" },
];

/** Thanh điều hướng: nền xanh navy đặc, viền đen 3px, dải sóng pixel phía dưới */
export default function Navbar() {
  const pathname = usePathname();
  const { t, lang, setLang } = useLang();
  const { navigate, demo, soundOn, toggleSound, streak, user } = useApp();

  if (["/login", "/signup", "/reset-password", "/terms", "/privacy"].includes(pathname)) return null;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-50">
      <div className="border-b-3 border-black bg-deep">
        <nav className="mx-auto flex h-[61px] max-w-7xl items-center gap-1.5 px-2 sm:gap-3 sm:px-5">
          <button onClick={() => navigate("/")} className="shrink-0" aria-label="成语之洋">
            <Logo size={46} withText />
          </button>

          <ul className="scrollbar-thin ml-auto flex items-center gap-0.5 overflow-x-auto py-1 sm:gap-1.5">
            {LINKS.map((l) => {
              const on = isActive(l.href);
              return (
                <li key={l.href}>
                  <button
                    onClick={() => navigate(l.href)}
                    aria-current={on ? "page" : undefined}
                    title={t(l.key)}
                    className={`flex min-h-11 min-w-9 items-center justify-center gap-2 whitespace-nowrap rounded-sm border-2 px-2 py-2 text-[15px] font-black sm:min-w-11 sm:px-3 ${
                      on
                        ? "border-black bg-coral text-ink shadow-[3px_3px_0_#000]"
                        : "border-transparent text-white hover:border-black hover:bg-secondary hover:text-ink hover:shadow-[3px_3px_0_#000]"
                    }`}
                  >
                    <Icon n={l.icon} className="h-6 w-6" />
                    <span className="hidden xl:inline">{t(l.key)}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user && streak && (
              <span
                title={t("streak.tip").replace("{n}", String(streak.count))}
                className="hidden items-center gap-1 rounded-sm border-2 border-black bg-buoy px-2 py-1.5 text-sm font-black text-ink shadow-[2px_2px_0_#000] sm:flex"
              >
                <Icon n="sail" /> {streak.count}
              </span>
            )}
            <button
              onClick={toggleSound}
              aria-label={soundOn ? t("um.soundOff") : t("um.soundOn")}
              title={soundOn ? t("um.soundOff") : t("um.soundOn")}
              className="nb-press grid h-10 w-10 place-items-center rounded-sm border-2 border-black bg-white text-ink shadow-[2px_2px_0_#000]"
            >
              <Icon n={soundOn ? "volume" : "mute"} className="h-5 w-5" />
            </button>
            <div className="flex rounded-sm border-2 border-black bg-white text-xs font-black shadow-[2px_2px_0_#000]">
              {(["vi", "zh"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  aria-pressed={lang === l}
                  className={`min-h-9 px-2.5 ${l === "zh" ? "border-l-2 border-black" : ""} ${lang === l ? "bg-buoy text-ink" : "text-ink hover:bg-secondary"}`}
                >
                  {l === "vi" ? "VI" : "中"}
                </button>
              ))}
            </div>
            {user ? (
              <UserMenu />
            ) : (
              <button onClick={() => (window.location.href = "/login")} className="nb-press rounded-sm border-2 border-black bg-coral px-3 py-2 text-sm font-black text-ink shadow-[3px_3px_0_#000]">
                {t("nav.login")}
              </button>
            )}
          </div>
        </nav>
      </div>
      <div className="px-wave" aria-hidden />
      {demo && <div className="border-b-2 border-black bg-buoy px-4 py-1 text-center text-xs font-bold text-ink">{t("common.demo")}</div>}
    </header>
  );
}
