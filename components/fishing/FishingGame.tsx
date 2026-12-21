"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang, type DictKey } from "@/lib/i18n";
import { api, lsGet, lsSet } from "@/lib/client";
import { playSound, setAmbience } from "@/lib/sound";
import { WEATHER_KINDS, randomWeather, type Weather } from "@/lib/weather";
import { Icon, SpriteG, type IconName } from "@/components/pixel/Pixel";
import { SPRITES } from "@/components/pixel/sprites";
import { FishingEngine, RARITY_COLOR, SPECIES, isDouble, type GameEvent, type Mode, type Species } from "./engine";

const HELP_KEY = "chengyu:fishHelp:v2";
const DEX_KEY = "chengyu:fishDex";

function FishIcon({ id, size = 40 }: { id: Species["id"]; size?: number }) {
  const rows = SPRITES[id] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <svg viewBox={`0 0 ${w} ${rows.length}`} width={size} height={(size * rows.length) / w} aria-hidden shapeRendering="crispEdges">
      <SpriteG name={id} />
    </svg>
  );
}

const W_ICON: Record<string, IconName> = { clear: "sun", cloudy: "waves", rain: "waves", storm: "zap", snow: "sparkles", fog: "eye" };

/**
 * Game "Câu cá lấy may" — người chơi nhập vai ông ngư dân, mỗi ngày câu 1 lần.
 * - Máy tính: ←/→ (A/D) chèo thuyền · Enter/Space: quăng câu, giật cần, giữ để kéo.
 * - Điện thoại: chạm/giữ 2 cạnh màn hình để chèo · nút Câu góc dưới.
 * - Thời tiết lấy theo vị trí gần đúng (IP), không có thì ngẫu nhiên.
 */
export default function FishingGame({
  onBite,
  onCatch,
  paused,
  onSkip,
  skipLabel,
  streakText,
}: {
  onBite: (sp: Species) => void;
  onCatch: (sp: Species) => Promise<void>;
  paused: boolean;
  onSkip: () => void;
  skipLabel: string;
  streakText?: string | null;
}) {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const eng = useRef<FishingEngine | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [help, setHelp] = useState(false);
  const [toast, setToast] = useState<{ key: number; text: string; sp?: Species; tone: "good" | "bad" | "info" } | null>(null);
  const [dex, setDex] = useState<Record<string, number>>({});
  const [touch, setTouch] = useState(false);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [titleSmall, setTitleSmall] = useState(false);
  const busy = useRef(false);
  const cbs = useRef({ onBite, onCatch });
  cbs.current = { onBite, onCatch };
  const zhRef = useRef(zh);
  zhRef.current = zh;
  const tRef = useRef(t);
  tRef.current = t;

  const say = useCallback((text: string, tone: "good" | "bad" | "info" = "info", sp?: Species) => setToast({ key: Date.now(), text, sp, tone }), []);

  useEffect(() => {
    setDex(lsGet<Record<string, number>>(DEX_KEY, {}));
    setTouch(window.matchMedia("(hover: none), (pointer: coarse)").matches);
    if (!lsGet<boolean>(HELP_KEY, false)) setHelp(true);
  }, []);

  // khởi động engine
  useEffect(() => {
    if (!canvas.current) return;
    const handle = async (e: GameEvent) => {
      const tt = tRef.current;
      if (e.type === "mode") {
        setMode(e.mode);
        if (e.mode !== "idle" && e.mode !== "paused") setTitleSmall(true);
      } else if (e.type === "sound") playSound(e.name);
      else if (e.type === "rowing") {
        setAmbience({ rowing: e.on });
        if (e.on) setTitleSmall(true);
      } else if (e.type === "escaped") say(tt("fg.escaped"), "bad");
      else if (e.type === "snapped") {
        say(tt("fg.snapped"), "bad");
        if (navigator.vibrate) navigator.vibrate(120);
      } else if (e.type === "bite") {
        if (navigator.vibrate) navigator.vibrate([40, 40, 60]);
        cbs.current.onBite(e.species);
      } else if (e.type === "caught") {
        const sp = e.species;
        setDex((d) => {
          const n = { ...d, [sp.id]: (d[sp.id] || 0) + 1 };
          lsSet(DEX_KEY, n);
          return n;
        });
        if (busy.current) return;
        busy.current = true;
        const name = zhRef.current ? sp.zh : sp.vi;
        say(`${tt("fg.caught").replace("{fish}", name)}${isDouble(sp) ? ` · ${tt("fg.double")}` : ""}`, "good", sp);
        try {
          await cbs.current.onCatch(sp);
        } finally {
          busy.current = false;
        }
      }
    };
    const en = new FishingEngine(canvas.current, (e) => void handle(e));
    eng.current = en;
    if (process.env.NODE_ENV !== "production") (window as unknown as { __fish?: FishingEngine }).__fish = en;
    const ro = new ResizeObserver(() => en.resize());
    ro.observe(canvas.current);
    setAmbience({ active: true, rowing: false });
    // thời tiết tại vị trí người dùng (theo IP), lỗi -> ngẫu nhiên
    api<Weather>("/api/weather")
      .then((w) => {
        en.setWeather(w);
        setWeather(w);
      })
      .catch(() => {
        const w = randomWeather();
        en.setWeather(w);
        setWeather(w);
      });
    return () => {
      ro.disconnect();
      en.destroy();
      eng.current = null;
      setAmbience({ active: false, rowing: false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => eng.current?.setLang(zh), [zh]);
  useEffect(() => {
    if (weather) setAmbience({ weather: weather.kind, night: weather.night });
  }, [weather]);
  useEffect(() => {
    if (help) return;
    const id = setTimeout(() => setTitleSmall(true), touch ? 3500 : 7000);
    return () => clearTimeout(id);
  }, [help, touch]);

  // tạm dừng khi có bảng phủ
  useEffect(() => {
    eng.current?.pause(paused || help);
  }, [paused, help]);

  // bàn phím
  useEffect(() => {
    const isField = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (isField(e) || paused) return;
      const en = eng.current;
      if (!en) return;
      if (help) {
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          closeHelp();
        }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        en.left = true;
        e.preventDefault();
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        en.right = true;
        e.preventDefault();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!e.repeat) en.press();
      } else if (e.key === "?" || e.key === "h" || e.key === "H") setHelp(true);
    };
    const up = (e: KeyboardEvent) => {
      const en = eng.current;
      if (!en) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") en.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") en.right = false;
      if (e.key === "Enter" || e.key === " ") en.release();
    };
    const blur = () => {
      const en = eng.current;
      if (en) {
        en.left = en.right = false;
        en.release();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  });

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  const closeHelp = () => {
    lsSet(HELP_KEY, true);
    setHelp(false);
  };

  /** bấm ô thời tiết: đổi lần lượt các kiểu trời (hết vòng thì đổi ngày/đêm) */
  const cycleWeather = () => {
    const w = weather || randomWeather();
    const i = WEATHER_KINDS.indexOf(w.kind);
    const nextKind = WEATHER_KINDS[(i + 1) % WEATHER_KINDS.length];
    const night = i === WEATHER_KINDS.length - 1 ? !w.night : w.night;
    const n: Weather = { ...w, kind: nextKind, night, rainbow: nextKind === "clear" && !night, wind: nextKind === "storm" ? 45 : nextKind === "rain" ? 22 : 10 };
    eng.current?.setWeather(n);
    setWeather(n);
  };

  const hint =
    mode === "line"
      ? t(touch ? "fg.hintLineTouch" : "fg.hintLine")
      : mode === "bite"
        ? t(touch ? "fg.hintBiteTouch" : "fg.hintBite")
        : mode === "fight"
          ? t(touch ? "fg.hintFightTouch" : "fg.hintFight")
          : mode === "cast" || mode === "landing"
            ? ""
            : touch
              ? t("fg.hintIdleTouch")
              : t("fg.hintIdle");
  const actionLabel = mode === "idle" ? t("fg.btnCast") : mode === "bite" ? t("fg.btnStrike") : t("fg.btnReel");
  const got = SPECIES.filter((s) => dex[s.id]).length;

  const edge = (side: "left" | "right") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      if (eng.current) eng.current[side] = true;
    },
    onPointerUp: () => eng.current && (eng.current[side] = false),
    onPointerCancel: () => eng.current && (eng.current[side] = false),
    onPointerLeave: () => eng.current && (eng.current[side] = false),
  });

  const wLabel = weather ? `${t(`fg.w.${weather.kind}` as DictKey)}${weather.night ? ` · ${t("fg.w.night")}` : ""}` : "…";

  return (
    <div className="absolute inset-0 select-none overflow-hidden" style={{ touchAction: "none" }}>
      <canvas ref={canvas} className="absolute inset-0 block h-full w-full" role="img" aria-label={t("fish.title")} />

      {/* tiêu đề giữa trên — tự thu gọn khi bắt đầu chơi để không che cảnh */}
      <header
        className={`content-plate pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 text-center transition-all duration-300 ${titleSmall ? "top-2 hidden px-3 py-1 sm:block" : "top-14 w-[min(78vw,26rem)] px-4 py-2 sm:top-3"}`}
      >
        <h1 className={`font-display font-black leading-tight text-ink ${titleSmall ? "text-base sm:text-lg" : "text-xl sm:text-3xl"}`}>{t("fish.title")}</h1>
        {!titleSmall && <p className="text-xs font-semibold leading-snug text-ink/80 sm:text-sm">{t("fish.sub")}</p>}
      </header>

      {/* trái trên: thời tiết + bộ sưu tập */}
      <div className="absolute left-2 top-2 z-20 flex max-w-[42vw] flex-col items-start gap-1.5">
        <button
          onClick={cycleWeather}
          title={t("fg.w.change")}
          className="nb-press flex max-w-full items-center gap-1.5 rounded-sm border-2 border-black bg-white px-2 py-1 text-left text-[11px] font-black text-ink shadow-[3px_3px_0_#000] sm:px-2.5 sm:text-xs"
        >
          <Icon n={weather ? (weather.night ? "moon" : W_ICON[weather.kind]) : "sun"} />
          <span className="truncate">
            {weather?.city ? `${weather.city} · ` : ""}
            {weather?.temp != null ? `${weather.temp}° · ` : ""}
            {wLabel}
          </span>
        </button>
        <span className="hidden rounded-sm border-2 border-black bg-buoy px-2.5 py-1 text-xs font-black text-ink shadow-[3px_3px_0_#000] sm:inline-block">
          <Icon n="fishIcon" /> {t("fg.dex")}: {got}/{SPECIES.length}
        </span>
        {streakText && <span className="hidden rounded-sm border-2 border-black bg-white px-2.5 py-1 text-xs font-black text-ink shadow-[3px_3px_0_#000] sm:inline-block"><Icon n="sail" /> {streakText}</span>}
      </div>
      <button
        onClick={() => setHelp(true)}
        className="nb-press absolute right-2 top-2 z-20 grid h-10 min-w-10 place-items-center rounded-sm border-2 border-black bg-white px-2 text-sm font-black text-ink shadow-[3px_3px_0_#000]"
        aria-label={t("fg.help")}
      >
        <span className="flex items-center gap-1"><Icon n="info" /> <span className="hidden sm:inline">{t("fg.help")}</span></span>
      </button>

      {hint && !help && !paused && (titleSmall || !touch) && (
        <p
          className={`pointer-events-none absolute left-1/2 z-20 w-max max-w-[88vw] -translate-x-1/2 rounded-sm border-2 border-black px-3 py-1.5 text-center text-xs font-black text-ink shadow-[3px_3px_0_#000] sm:text-sm ${mode === "bite" ? "animate-pulse bg-coral" : "bg-white"} ${touch ? "top-[52px]" : mode === "fight" ? "bottom-24" : "bottom-14"}`}
        >
          {hint}
        </p>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            initial={{ y: -16, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: (p: number) => Math.floor(p * 4) / 4 }}
            className={`pointer-events-none absolute left-1/2 z-30 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-sm border-3 border-black px-4 py-2 text-sm font-black text-ink shadow-[4px_4px_0_#000] sm:text-base ${touch ? "top-[96px]" : "top-[60px]"} ${toast.tone === "good" ? "bg-buoy" : toast.tone === "bad" ? "bg-reef text-white" : "bg-white"}`}
          >
            {toast.sp && <FishIcon id={toast.sp.id} size={36} />}
            <span>{toast.text}</span>
            {toast.sp && (
              <span className="rounded-sm border-2 border-black px-1.5 text-[10px] uppercase text-ink" style={{ background: RARITY_COLOR[toast.sp.rarity] }}>
                {t(`fg.r.${toast.sp.rarity}` as DictKey)}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {touch && !help && !paused && (
        <>
          <div {...edge("left")} className="absolute bottom-16 left-0 top-24 z-10 flex w-[22%] items-center justify-start pl-1" aria-label="←">
            <span className={`grid h-14 w-11 place-items-center rounded-sm border-2 border-black bg-white/80 text-xl font-black text-ink ${mode !== "idle" ? "opacity-30" : ""}`}>‹</span>
          </div>
          <div {...edge("right")} className="absolute bottom-[200px] right-0 top-24 z-10 flex w-[22%] items-center justify-end pr-1" aria-label="→">
            <span className={`grid h-14 w-11 place-items-center rounded-sm border-2 border-black bg-white/80 text-xl font-black text-ink ${mode !== "idle" ? "opacity-30" : ""}`}>›</span>
          </div>
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              eng.current?.press();
            }}
            onPointerUp={() => eng.current?.release()}
            onPointerCancel={() => eng.current?.release()}
            onPointerLeave={() => eng.current?.release()}
            className={`absolute bottom-[104px] right-3 z-20 grid h-[84px] w-[84px] place-items-center rounded-full border-4 border-black text-sm font-black text-ink shadow-[4px_4px_0_#000] active:translate-y-0.5 ${mode === "bite" ? "animate-pulse bg-coral" : "bg-buoy"}`}
          >
            <span className="flex flex-col items-center leading-none">
              <Icon n="rod" />
              <span className="mt-1">{actionLabel}</span>
            </span>
          </button>
        </>
      )}

      {!help && (
        <button onClick={onSkip} className="absolute bottom-3 left-2 z-20 min-h-10 rounded-sm border-2 border-black bg-white px-3 text-xs font-bold text-ink underline underline-offset-4 shadow-[2px_2px_0_#000] sm:text-sm">
          {skipLabel}
        </button>
      )}

      {/* bảng hướng dẫn + bộ sưu tập cá */}
      <AnimatePresence>
        {help && (
          <motion.div key="help" className="absolute inset-0 z-40 flex items-center justify-center bg-ink/75 p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="glass animate-pop max-h-[90%] w-full max-w-2xl overflow-y-auto rounded-sm p-5 scrollbar-thin sm:p-6" role="dialog" aria-label={t("fg.help")}>
              <h2 className="text-center font-display text-2xl font-black text-ink sm:text-3xl"><Icon n="rod" /> {t("fg.howTitle")}</h2>
              <p className="mx-auto mt-2 max-w-lg rounded-sm border-2 border-black bg-buoy px-3 py-1.5 text-center text-sm font-black text-ink">{t("fg.oncePerDay")}</p>
              <ol className="mt-4 space-y-2 text-sm font-semibold text-ink sm:text-base">
                {(["fg.how1", "fg.how2", "fg.how3", "fg.how4", "fg.how5", "fg.how6"] as const).map((k, i) => (
                  <li key={k} className="flex gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-sm border-2 border-black bg-buoy text-xs font-black">{i + 1}</span>
                    <span>{t(k)}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-bold text-ink sm:grid-cols-3">
                <span className="rounded-sm border-2 border-black bg-white px-2 py-1.5"><kbd className="rounded-sm border-2 border-black bg-sand px-1">←</kbd> <kbd className="rounded-sm border-2 border-black bg-sand px-1">→</kbd> {t("fg.kMove")}</span>
                <span className="rounded-sm border-2 border-black bg-white px-2 py-1.5"><kbd className="rounded-sm border-2 border-black bg-sand px-1">Enter</kbd> {t("fg.kAction")}</span>
                <span className="col-span-2 rounded-sm border-2 border-black bg-white px-2 py-1.5 sm:col-span-1">{t("fg.kTouch")}</span>
              </div>
              <h3 className="mt-5 text-sm font-black uppercase tracking-wide text-deep">
                {t("fg.species")} · {got}/{SPECIES.length}
              </h3>
              <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SPECIES.map((s) => (
                  <li key={s.id} className={`flex flex-col items-center gap-1 rounded-sm border-2 border-black p-2 text-center ${dex[s.id] ? "bg-white" : "bg-sand"}`}>
                    <FishIcon id={s.id} size={s.rarity === "legendary" ? 54 : s.id === "sardine" ? 30 : 42} />
                    <span className={`text-xs font-bold text-ink ${zh ? "font-han" : ""}`}>{zh ? s.zh : s.vi}</span>
                    <span className="rounded-sm border-2 border-black px-1.5 text-[10px] font-black text-ink" style={{ background: RARITY_COLOR[s.rarity] }}>
                      {t(`fg.r.${s.rarity}` as DictKey)}
                      {isDouble(s) ? " · ×2" : ""}
                    </span>
                    {!!dex[s.id] && <span className="text-[10px] font-bold text-deep"><Icon n="check" /> ×{dex[s.id]}</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-center text-xs font-semibold text-sea-800">{t("fg.doubleNote")}</p>
              <div className="mt-5 flex justify-center">
                <button ref={(el) => el?.focus({ preventScroll: true })} onClick={closeHelp} className="nb-press animate-glow rounded-sm border-4 border-black bg-buoy px-8 py-3 text-lg font-black text-ink shadow-[4px_4px_0_#000]">
                  <Icon n="rod" /> {t("fg.start")}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
