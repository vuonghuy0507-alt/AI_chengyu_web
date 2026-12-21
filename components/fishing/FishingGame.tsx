"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import { lsGet, lsSet } from "@/lib/client";
import { playSound } from "@/lib/sound";
import { Icon, SpriteG } from "@/components/pixel/Pixel";
import { SPRITES } from "@/components/pixel/sprites";
import { FishingEngine, RARITY_COLOR, SPECIES, type GameEvent, type Mode, type Species } from "./engine";

const HELP_KEY = "chengyu:fishHelp:v1";
const STATS_KEY = "chengyu:fishStats";
type Stats = { day: string; basket: number; score: number; best: number };
const today = () => new Date().toLocaleDateString("en-CA");

function FishIcon({ id, size = 40 }: { id: Species["id"]; size?: number }) {
  const rows = SPRITES[id] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <svg viewBox={`0 0 ${w} ${rows.length}`} width={size} height={(size * rows.length) / w} aria-hidden shapeRendering="crispEdges">
      <SpriteG name={id} />
    </svg>
  );
}

/**
 * Game "Câu cá lấy may": người chơi nhập vai ông ngư dân.
 * - Máy tính: ←/→ (A/D) chèo thuyền · Enter/Space: quăng câu, giật cần, giữ để kéo.
 * - Điện thoại: chạm/giữ 2 cạnh màn hình để chèo · nút Câu góc dưới.
 * onCatch trả "daily" nếu con cá mở thông điệp may mắn trong ngày (game tạm dừng), "free" nếu chỉ cộng điểm.
 */
export default function FishingGame({
  onCatch,
  paused,
  onSkip,
  skipLabel,
  streakText,
}: {
  onCatch: (sp: Species) => Promise<"daily" | "free">;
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
  const [stats, setStats] = useState<Stats>({ day: today(), basket: 0, score: 0, best: 0 });
  const [touch, setTouch] = useState(false);
  const busy = useRef(false);
  const onCatchRef = useRef(onCatch);
  onCatchRef.current = onCatch;

  const say = useCallback((text: string, tone: "good" | "bad" | "info" = "info", sp?: Species) => setToast({ key: Date.now(), text, sp, tone }), []);

  useEffect(() => {
    const s = lsGet<Stats | null>(STATS_KEY, null);
    setStats(s && s.day === today() ? s : { day: today(), basket: 0, score: 0, best: s?.best || 0 });
    setTouch(window.matchMedia("(hover: none), (pointer: coarse)").matches);
    if (!lsGet<boolean>(HELP_KEY, false)) setHelp(true);
  }, []);

  // khởi động engine
  useEffect(() => {
    if (!canvas.current) return;
    const handle = async (e: GameEvent) => {
      if (e.type === "mode") setMode(e.mode);
      else if (e.type === "sound") playSound(e.name);
      else if (e.type === "escaped") say(t("fg.escaped"), "bad");
      else if (e.type === "snapped") {
        say(t("fg.snapped"), "bad");
        if (navigator.vibrate) navigator.vibrate(120);
      } else if (e.type === "caught") {
        const sp = e.species;
        setStats((s) => {
          const n = { day: today(), basket: s.basket + 1, score: s.score + sp.pts, best: Math.max(s.best, s.score + sp.pts) };
          lsSet(STATS_KEY, n);
          return n;
        });
        const name = zhRef.current ? sp.zh : sp.vi;
        if (busy.current) return;
        busy.current = true;
        say(`${t("fg.caught").replace("{fish}", name)} +${sp.pts}`, "good", sp);
        try {
          await onCatchRef.current(sp);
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
    return () => {
      ro.disconnect();
      en.destroy();
      eng.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const zhRef = useRef(zh);
  zhRef.current = zh;
  useEffect(() => eng.current?.setLang(zh), [zh]);

  // tạm dừng khi có bảng phủ (hướng dẫn / thẻ thông điệp)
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
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const closeHelp = () => {
    lsSet(HELP_KEY, true);
    setHelp(false);
  };

  const hint =
    mode === "line" ? t(touch ? "fg.hintLineTouch" : "fg.hintLine") : mode === "bite" ? t(touch ? "fg.hintBiteTouch" : "fg.hintBite") : mode === "fight" ? t(touch ? "fg.hintFightTouch" : "fg.hintFight") : mode === "cast" ? "" : touch ? t("fg.hintIdleTouch") : t("fg.hintIdle");
  const actionLabel = mode === "idle" ? t("fg.btnCast") : mode === "bite" ? t("fg.btnStrike") : t("fg.btnReel");

  // vùng chạm 2 cạnh (điện thoại)
  const edge = (side: "left" | "right") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      if (eng.current) eng.current[side] = true;
    },
    onPointerUp: () => eng.current && (eng.current[side] = false),
    onPointerCancel: () => eng.current && (eng.current[side] = false),
    onPointerLeave: () => eng.current && (eng.current[side] = false),
  });

  return (
    <div className="absolute inset-0 select-none overflow-hidden" style={{ touchAction: "none" }}>
      <canvas ref={canvas} className="absolute inset-0 block h-full w-full" role="img" aria-label={t("fish.title")} />

      {/* tiêu đề giữa trên */}
      <header className="content-plate pointer-events-none absolute left-1/2 top-12 z-20 w-[min(86vw,34rem)] -translate-x-1/2 px-4 py-2 text-center sm:top-3 sm:py-2.5">
        <h1 className="font-display text-2xl font-black leading-tight text-ink sm:text-4xl">{t("fish.title")}</h1>
        <p className="text-sm font-semibold leading-snug text-ink/80 sm:text-base">{t("fish.sub")}</p>
      </header>

      {/* giỏ cá + điểm (trái trên) và nút trợ giúp (phải trên) */}
      <div className="absolute left-2 top-2 z-20 hidden flex-col gap-1.5 sm:flex">
        <span className="rounded-sm border-2 border-black bg-white px-2.5 py-1 text-xs font-black text-ink shadow-[3px_3px_0_#000]">
          <Icon n="fishIcon" /> {t("fg.basket")}: {stats.basket}
        </span>
        <span className="rounded-sm border-2 border-black bg-buoy px-2.5 py-1 text-xs font-black text-ink shadow-[3px_3px_0_#000]">
          <Icon n="star" /> {t("fg.score")}: {stats.score} · {t("fg.best")}: {stats.best}
        </span>
        {streakText && <span className="rounded-sm border-2 border-black bg-white px-2.5 py-1 text-xs font-black text-ink shadow-[3px_3px_0_#000]"><Icon n="sail" /> {streakText}</span>}
      </div>
      <button
        onClick={() => setHelp(true)}
        className="nb-press absolute right-2 top-2 z-20 grid h-11 min-w-11 place-items-center rounded-sm border-2 border-black bg-white px-2 text-sm font-black text-ink shadow-[3px_3px_0_#000]"
        aria-label={t("fg.help")}
      >
        <span className="flex items-center gap-1"><Icon n="info" /> <span className="hidden sm:inline">{t("fg.help")}</span></span>
      </button>
      {/* giỏ cá gọn trên điện thoại */}
      <span className="absolute left-2 top-2 z-20 rounded-sm border-2 border-black bg-buoy px-2 py-1 text-xs font-black text-ink shadow-[2px_2px_0_#000] sm:hidden">
        <Icon n="fishIcon" /> {stats.basket} · {stats.score}
      </span>

      {/* gợi ý theo tình huống */}
      {hint && !help && !paused && (
        <p
          className={`pointer-events-none absolute left-1/2 z-20 w-max max-w-[88vw] -translate-x-1/2 rounded-sm border-2 border-black px-3 py-1.5 text-center text-xs font-black text-ink shadow-[3px_3px_0_#000] sm:text-sm ${mode === "bite" ? "animate-pulse bg-coral" : "bg-white"} ${touch ? "top-[150px]" : mode === "fight" ? "bottom-24" : "bottom-16"}`}
        >
          {hint}
        </p>
      )}

      {/* thông báo bắt được / hụt */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            initial={{ y: -16, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: (p: number) => Math.floor(p * 4) / 4 }}
            className={`pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 ${touch ? "top-[196px]" : "top-[128px]"} items-center gap-2 rounded-sm border-3 border-black px-4 py-2 text-sm font-black text-ink shadow-[4px_4px_0_#000] sm:text-base ${toast.tone === "good" ? "bg-buoy" : toast.tone === "bad" ? "bg-reef text-white" : "bg-white"}`}
          >
            {toast.sp && <FishIcon id={toast.sp.id} size={36} />}
            <span>{toast.text}</span>
            {toast.sp && (
              <span className="rounded-sm border-2 border-black px-1.5 text-[10px] uppercase" style={{ background: RARITY_COLOR[toast.sp.rarity] }}>
                {t(`fg.r.${toast.sp.rarity}` as "fg.r.common")}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* điện thoại: 2 cạnh để chèo + nút Câu */}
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

      {/* bỏ qua */}
      {!help && (
        <button onClick={onSkip} className="absolute bottom-3 left-2 z-20 min-h-10 rounded-sm border-2 border-black bg-white px-3 text-xs font-bold text-ink underline underline-offset-4 shadow-[2px_2px_0_#000] sm:text-sm">
          {skipLabel}
        </button>
      )}

      {/* bảng hướng dẫn */}
      <AnimatePresence>
        {help && (
          <motion.div key="help" className="absolute inset-0 z-40 flex items-center justify-center bg-ink/75 p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="glass animate-pop max-h-[88%] w-full max-w-2xl overflow-y-auto rounded-sm p-5 scrollbar-thin sm:p-6" role="dialog" aria-label={t("fg.help")}>
              <h2 className="text-center font-display text-2xl font-black text-ink sm:text-3xl"><Icon n="rod" /> {t("fg.howTitle")}</h2>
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
              <h3 className="mt-5 text-sm font-black uppercase tracking-wide text-deep">{t("fg.species")}</h3>
              <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SPECIES.map((s) => (
                  <li key={s.id} className="flex flex-col items-center gap-1 rounded-sm border-2 border-black bg-white p-2 text-center">
                    <FishIcon id={s.id} size={s.rarity === "legendary" ? 52 : 40} />
                    <span className={`text-xs font-bold text-ink ${zh ? "font-han" : ""}`}>{zh ? s.zh : s.vi}</span>
                    <span className="rounded-sm border-2 border-black px-1.5 text-[10px] font-black text-ink" style={{ background: RARITY_COLOR[s.rarity] }}>
                      {t(`fg.r.${s.rarity}` as "fg.r.common")} · +{s.pts}
                    </span>
                  </li>
                ))}
              </ul>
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
