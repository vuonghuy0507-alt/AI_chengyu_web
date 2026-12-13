"use client";

import { useState, useEffect, type ComponentProps } from "react";
import Image from "next/image";
import { Playfair_Display } from "next/font/google";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

type MotionDivProps = ComponentProps<"div"> & {
  animate?: unknown;
  transition?: unknown;
  onAnimationComplete?: () => void;
  style?: ComponentProps<"div">["style"] & { originY?: number };
};

// Lightweight local fallback for the motion.div usages in this page.
const motion = {
  div: ({
    animate: _animate,
    transition: _transition,
    onAnimationComplete,
    style,
    ...props
  }: MotionDivProps) => {
    const { originY: _originY, ...divStyle } = style ?? {};
    return <div {...props} style={divStyle} onAnimationEnd={onAnimationComplete} />;
  },
};

const useReducedMotion = () => false;

/** Font tiêu đề sang trọng (Google Fonts qua next/font) */
const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  weight: ["700", "900"],
  display: "swap",
});

/**
 * Các giai đoạn chuyển cảnh:
 *  idle -> wave (sóng lớn) -> sailing (thuyền rời đi) -> learn (tìm kiếm)
 */
type Phase = "idle" | "wave" | "sailing" | "learn";

/* ------------------------------------------------------------------ */
/* Keyframes CSS cho các phần còn lại (sóng, bong bóng, mặt trời...)   */
/* Thuyền và mây dùng Framer Motion nên không cần keyframes ở đây.     */
/* ------------------------------------------------------------------ */
const css = `
  @keyframes wave-x {
    from { transform: translateX(0); }
    to   { transform: translateX(-50%); }
  }
  @keyframes bubble-rise {
    0%   { transform: translateY(0) translateX(0) scale(0.6); opacity: 0; }
    15%  { opacity: 0.7; }
    50%  { transform: translateY(-25vh) translateX(10px) scale(1); }
    100% { transform: translateY(-52vh) translateX(-8px) scale(1.1); opacity: 0; }
  }
  @keyframes sun-pulse {
    0%, 100% { transform: scale(1);    opacity: 0.55; }
    50%      { transform: scale(1.25); opacity: 0.85; }
  }
  @keyframes big-wave-sweep {
    from { transform: translateX(-220vw); }
    to   { transform: translateX(100vw); }
  }
  @keyframes fade-up {
    from { opacity: 0; transform: translateY(24px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .animate-wave     { animation: wave-x linear infinite; }
  .animate-bubble   { animation: bubble-rise ease-in infinite; }
  .animate-sun      { animation: sun-pulse 5s ease-in-out infinite; }
  .animate-big-wave { animation: big-wave-sweep 3s cubic-bezier(0.45, 0.05, 0.55, 0.95) both; }
  .animate-fade-up  { animation: fade-up 0.9s ease-out both; }

  @media (prefers-reduced-motion: reduce) {
    .animate-wave, .animate-bubble, .animate-sun { animation: none; }
    .animate-big-wave { animation-duration: 0.6s; }
  }
`;

/* Bong bóng: dữ liệu cố định (không dùng Math.random để tránh lỗi hydration) */
const bubbles = [
  { left: "6%", size: 10, duration: 9, delay: 0 },
  { left: "14%", size: 16, duration: 12, delay: 3 },
  { left: "22%", size: 8, duration: 8, delay: 6 },
  { left: "31%", size: 14, duration: 11, delay: 1 },
  { left: "40%", size: 9, duration: 10, delay: 5 },
  { left: "48%", size: 18, duration: 13, delay: 2 },
  { left: "57%", size: 11, duration: 9, delay: 7 },
  { left: "65%", size: 15, duration: 12, delay: 4 },
  { left: "73%", size: 8, duration: 8, delay: 8 },
  { left: "81%", size: 13, duration: 11, delay: 0.5 },
  { left: "88%", size: 17, duration: 14, delay: 6 },
  { left: "94%", size: 10, duration: 10, delay: 3 },
];

/* ------------------------------------------------------------------ */
/* Sóng nước ở đường chân trời (SVG lặp liền mạch)                     */
/* ------------------------------------------------------------------ */
const wavePath =
  "M0 60 Q180 0 360 60 T720 60 T1080 60 T1440 60 T1800 60 T2160 60 T2520 60 T2880 60 V140 H0 Z";

function Wave({
  className,
  duration,
  reverse = false,
}: {
  className: string;
  duration: number;
  reverse?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 2880 140"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`animate-wave absolute left-0 h-16 w-[200%] sm:h-20 ${className}`}
      style={{
        animationDuration: `${duration}s`,
        animationDirection: reverse ? "reverse" : "normal",
      }}
    >
      <path d={wavePath} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Con sóng lớn tràn qua màn hình                                      */
/* ------------------------------------------------------------------ */
const bigWaveBody =
  "M0 0 H820 C900 0 960 80 930 170 C905 240 965 265 940 340 C915 410 985 450 950 530 C935 570 960 600 1000 600 H0 Z";
const bigWaveFront =
  "M820 0 C900 0 960 80 930 170 C905 240 965 265 940 340 C915 410 985 450 950 530 C935 570 960 600 1000 600";

function BigWave({
  fill,
  delay,
  foam = false,
  onEnd,
}: {
  fill: string;
  delay: number;
  foam?: boolean;
  onEnd?: () => void;
}) {
  return (
    <svg
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="animate-big-wave absolute left-0 top-0 h-full w-[220vw]"
      style={{ animationDelay: `${delay}s` }}
      onAnimationEnd={onEnd}
    >
      <path d={bigWaveBody} className={fill} />
      {foam && (
        <>
          <path
            d={bigWaveFront}
            fill="none"
            stroke="white"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray="1 26"
            vectorEffect="non-scaling-stroke"
            opacity="0.95"
          />
          <path
            d={bigWaveFront}
            fill="none"
            stroke="white"
            strokeWidth="8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0.85"
          />
        </>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Thanh tìm kiếm (SearchBar)                                          */
/* ------------------------------------------------------------------ */
function SearchBar({
  placeholder = "Nhập thành ngữ cần tìm...",
  onSearch,
}: {
  placeholder?: string;
  onSearch?: (query: string) => void;
}) {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const supabase = createClient();

  const handleSearch = async (searchQuery: string) => {
    if (!searchQuery) return;

    // Tìm kiếm trên Supabase (đã thêm meaning_cn)
    const { data, error } = await supabase
      .from("idioms")
      .select("id, word, pinyin, meaning_vi, meaning_cn")
      .or(`word.ilike.%${searchQuery}%,meaning_vi.ilike.%${searchQuery}%,meaning_cn.ilike.%${searchQuery}%`)
      .limit(10);

    if (error) {
      console.error("Lỗi tìm kiếm:", error);
      return;
    }

    console.log("Kết quả tìm kiếm:", data);
  };

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        handleSearch(query.trim());
        onSearch?.(query.trim());
      }}
      className="flex w-full max-w-xl items-center gap-2 rounded-full bg-white/95 p-2 pl-5 shadow-2xl ring-1 ring-white/60 transition focus-within:ring-4 focus-within:ring-amber-300/70"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5 shrink-0 text-slate-400"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        aria-label="Tìm kiếm thành ngữ"
        className="min-w-0 flex-1 bg-transparent py-2 text-base text-slate-800 placeholder:text-slate-400 focus:outline-none sm:text-lg"
      />

      <button
        type="submit"
        className="rounded-full bg-gradient-to-b from-amber-300 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:scale-105 hover:brightness-110 active:scale-100 sm:px-7 sm:text-base"
      >
        Tìm
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Trang chính                                                         */
/* ------------------------------------------------------------------ */
export default function Home() {
  const [phase, setPhase] = useState<Phase>("idle");
  const reduceMotion = useReducedMotion();
  
  // State quản lý user và supabase client
  const [user, setUser] = useState<User | null>(null);
  const supabase = createClient();

  // Lắng nghe trạng thái đăng nhập
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleStart = () => {
    if (phase === "idle") setPhase("wave");
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-sky-200">
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {/* ======================= THANH MENU TÀI KHOẢN ======================= */}
      <div className="absolute top-4 right-4 z-50 flex gap-3 items-center">
        {user ? (
          // Đã đăng nhập: Hiện tên + nút Đăng xuất
          <>
            <span className="px-4 py-2 bg-white/20 backdrop-blur-md rounded-full text-white font-semibold shadow-lg border border-white/30">
              Chào, {user.email?.split('@')[0]}!
            </span>
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-red-500/80 hover:bg-red-600 rounded-full text-white font-semibold transition shadow-lg"
            >
              Đăng xuất
            </button>
          </>
        ) : (
          // Chưa đăng nhập: Hiện 2 nút Đăng nhập / Đăng ký
          <>
            <Link 
              href="/login" 
              className="px-5 py-2.5 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-full text-white font-semibold transition shadow-lg border border-white/30"
            >
              Đăng nhập
            </Link>
            <Link 
              href="/signup" 
              className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 rounded-full text-white font-semibold transition shadow-lg"
            >
              Đăng ký
            </Link>
          </>
        )}
      </div>

      {/* ============================ BẦU TRỜI ============================ */}
      <section
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[42%] overflow-hidden bg-gradient-to-b from-sky-400 via-sky-300 to-sky-200"
      >
        <motion.div
          className="absolute inset-y-0 -inset-x-[6%]"
          animate={reduceMotion ? undefined : { x: ["-4%", "4%"] }}
          transition={{
            duration: 40,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "easeInOut",
          }}
        >
          <Image
            src="/clouds.png"
            alt=""
            fill
            sizes="112vw"
            className="object-cover object-top"
            priority
          />
        </motion.div>

        <div className="absolute right-[7%] top-[9%]">
          <div className="animate-sun absolute -inset-8 rounded-full bg-yellow-200/70 blur-2xl" />
          <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-yellow-200 to-amber-400 shadow-[0_0_40px_10px_rgba(253,224,71,0.6)] sm:h-20 sm:w-20" />
        </div>
      </section>

      {/* ============================ MẶT NƯỚC ============================ */}
      <section className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-b from-blue-400 to-blue-800">
        <div className="pointer-events-none absolute inset-x-0 -top-10 h-20 overflow-hidden sm:-top-12">
          <Wave className="top-0 fill-blue-300/60" duration={22} reverse />
          <Wave className="top-3 fill-blue-400" duration={14} />
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/20 to-transparent" />

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {bubbles.map((b, i) => (
            <span
              key={i}
              className="animate-bubble absolute bottom-0 rounded-full border border-white/60 bg-white/25 shadow-inner"
              style={{
                left: b.left,
                width: b.size,
                height: b.size,
                animationDuration: `${b.duration}s`,
                animationDelay: `${b.delay}s`,
              }}
            />
          ))}
        </div>
      </section>

      {/* ============================ CON THUYỀN ============================ */}
      {phase !== "learn" && (
        <div className="pointer-events-none absolute inset-x-0 top-[42%] z-10 -translate-y-[72%]">
          <motion.div
            className="flex justify-center"
            animate={{ x: phase === "sailing" ? "calc(60vw + 400px)" : 0 }}
            transition={{ duration: 5, ease: "easeIn" }}
            onAnimationComplete={() => {
              if (phase === "sailing") setPhase("learn");
            }}
          >
            <motion.div
              style={{ originY: 0.85 }}
              animate={
                reduceMotion
                  ? undefined
                  : { y: [0, 12, 0], rotate: [-2, 2, -2] }
              }
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <Image
                src="/boat.png"
                alt="Thuyền gỗ của người câu cá"
                width={800}
                height={600}
                priority
                className="h-auto w-[300px] select-none drop-shadow-xl sm:w-[400px] md:w-[460px]"
              />
            </motion.div>
          </motion.div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-[42%] z-20 h-16 -translate-y-2 overflow-hidden sm:h-20">
        <Wave className="top-0 fill-blue-400/90" duration={10} reverse />
      </div>

      {/* ===================== TIÊU ĐỀ + NÚT (giai đoạn đầu) ===================== */}
      {(phase === "idle" || phase === "wave") && (
        <>
          <header
            className={`absolute inset-x-0 top-[7%] z-30 px-4 text-center transition-all duration-700 ${
              phase === "idle" ? "opacity-100" : "-translate-y-6 opacity-0"
            }`}
          >
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.35em] text-white/90 drop-shadow sm:text-sm">
              Trò chơi trí tuệ dân gian
            </p>
            <h1
              className={`${playfair.className} text-5xl font-black leading-tight text-white sm:text-6xl md:text-7xl`}
              style={{ textShadow: "0 4px 0 rgba(30,64,175,0.35), 0 10px 24px rgba(7,89,133,0.5)" }}
            >
              Câu Cá <span className="text-amber-300">Thành Ngữ</span>
            </h1>
            <div className="mx-auto mt-4 h-1 w-24 rounded-full bg-gradient-to-r from-transparent via-amber-300 to-transparent" />
          </header>

          <div
            className={`absolute inset-x-0 bottom-[10%] z-30 flex justify-center px-4 transition-all duration-500 ${
              phase === "idle" ? "opacity-100" : "translate-y-6 opacity-0"
            }`}
          >
            <button
              type="button"
              onClick={handleStart}
              disabled={phase !== "idle"}
              className="rounded-full border-2 border-amber-200/80 bg-gradient-to-b from-amber-300 to-orange-500 px-10 py-4 text-xl font-bold text-white shadow-[0_8px_0_0_rgba(194,65,12,0.9),0_16px_30px_rgba(0,0,0,0.35)] transition duration-200 ease-out hover:scale-110 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/70 active:translate-y-1 active:scale-100 active:shadow-[0_3px_0_0_rgba(194,65,12,0.9),0_8px_16px_rgba(0,0,0,0.3)] disabled:cursor-default sm:px-14 sm:text-2xl"
            >
              ⛵ Bắt đầu hải trình
            </button>
          </div>
        </>
      )}

      {/* ============================ SÓNG LỚN ============================ */}
      {phase === "wave" && (
        <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
          <BigWave fill="fill-sky-200" delay={0} foam />
          <BigWave fill="fill-blue-500" delay={0.2} />
          <BigWave fill="fill-blue-800" delay={0.4} onEnd={() => setPhase("sailing")} />
        </div>
      )}

      {/* ============ DÒNG CHỮ + THANH TÌM KIẾM (sau khi thuyền đi khuất) ============ */}
      {phase === "learn" && (
        <section
          aria-live="polite"
          className="absolute inset-x-0 top-[22%] z-30 flex flex-col items-center gap-8 px-4 text-center"
        >
          <h2
            className={`${playfair.className} animate-fade-up text-4xl font-black text-white sm:text-5xl md:text-6xl`}
            style={{ textShadow: "0 4px 0 rgba(30,64,175,0.35), 0 10px 24px rgba(7,89,133,0.5)" }}
          >
            Bắt đầu <span className="text-amber-300">học thành ngữ</span>
          </h2>

          <div
            className="animate-fade-up flex w-full justify-center"
            style={{ animationDelay: "0.4s" }}
          >
            <SearchBar onSearch={(q) => console.log("Đang tìm:", q)} />
          </div>
        </section>
      )}
    </main>
  );
}