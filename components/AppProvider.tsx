"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LangProvider } from "@/lib/i18n";
import { lsGet, lsSet, todayKey } from "@/lib/client";
import { preloadSounds, setSoundEnabled, unlockAudio } from "@/lib/sound";
import { MotionConfig } from "framer-motion";
import GlobalLoading from "./GlobalLoading";
import ConsentGate from "./ConsentGate";

import { Icon } from "@/components/pixel/Pixel";
export interface Me {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  created_at: string | null;
}
type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  text: string;
  kind: ToastKind;
}
interface ChatIdiom {
  id: string;
  hanzi: string;
}
export interface Streak {
  count: number;
  best: number;
}

interface AppCtx {
  user: Me | null;
  userLoaded: boolean;
  refreshUser: () => Promise<void>;
  demo: boolean;
  aiReady: boolean;
  googleAuth: boolean;
  toast: (text: string, kind?: ToastKind) => void;
  navigate: (href: string) => void;
  /** Tăng mỗi khi bấm lại tab của trang hiện tại -> trang được dựng lại về trạng thái gốc */
  navNonce: number;
  chatIdiom: ChatIdiom | null;
  setChatIdiom: (i: ChatIdiom | null) => void;
  openChat: (prefill?: string) => void;
  chatRequest: { text: string; n: number } | null;
  soundOn: boolean;
  toggleSound: () => void;
  streak: Streak | null;
}

const Ctx = createContext<AppCtx | null>(null);
export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp phải nằm trong AppProvider");
  return c;
}


function Inner({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<Me | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [demo, setDemo] = useState(false);
  const [aiReady, setAiReady] = useState(true);
  const [googleAuth, setGoogleAuth] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [chatIdiom, setChatIdiom] = useState<ChatIdiom | null>(null);
  const [chatRequest, setChatRequest] = useState<{ text: string; n: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [navNonce, setNavNonce] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [streak, setStreak] = useState<Streak | null>(null);
  const navStart = useRef(0);
  const target = useRef<string | null>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownAt = useRef(0);

  const refreshUser = useCallback(async () => {
    try {
      const d = await fetch("/api/me", { cache: "no-store" }).then((r) => r.json());
      setUser(d.user || null);
      setDemo(!!d.demo);
      setAiReady(!!d.ai);
      setGoogleAuth(!!d.google);
    } catch {}
    setUserLoaded(true);
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser, pathname === "/login"]); // eslint-disable-line react-hooks/exhaustive-deps

  // Streak: cập nhật 1 lần mỗi phiên khi đã đăng nhập
  useEffect(() => {
    if (!user) return;
    const today = todayKey();
    const localKey = `chengyu:streak:${user.id}`;
    fetch("/api/streak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ today }) })
      .then((r) => r.json())
      .then((d) => {
        if (d.available) return setStreak({ count: d.count, best: d.best });
        // Chưa chạy migration 003 -> đếm tạm trong trình duyệt
        const s = lsGet<{ last: string; count: number; best: number } | null>(localKey, null);
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
        let next = { last: today, count: 1, best: 1 };
        if (s?.last === today) next = s;
        else if (s?.last === yKey) next = { last: today, count: s.count + 1, best: Math.max(s.best, s.count + 1) };
        else if (s) next = { last: today, count: 1, best: s.best };
        lsSet(localKey, next);
        setStreak({ count: next.count, best: next.best });
      })
      .catch(() => {});
  }, [user]);

  // Âm thanh: bật/tắt nhớ trong trình duyệt; chỉ phát sau thao tác đầu tiên
  useEffect(() => {
    const on = lsGet<boolean>("chengyu:sound", true);
    setSoundOn(on);
    setSoundEnabled(on);
    preloadSounds();
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  const toggleSound = useCallback(() => {
    setSoundOn((v) => {
      const n = !v;
      lsSet("chengyu:sound", n);
      setSoundEnabled(n);
      if (n) unlockAudio();
      return n;
    });
  }, []);

  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  /**
   * Điều hướng có màn hình chờ thuyền.
   * Bấm lại tab của chính trang đang mở -> về trạng thái gốc của trang (vd. /polish quay lại 2 lựa chọn).
   */
  const navigate = useCallback(
    (href: string) => {
      const path = href.split("?")[0];
      if (path === pathname) {
        router.push(href);
        setNavNonce((n) => n + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      navStart.current = Date.now();
      target.current = path;
      // chỉ hiện màn hình chờ khi chuyển trang thật sự lâu (>220ms); trang đã tải sẵn thì mở ngay
      if (showTimer.current) clearTimeout(showTimer.current);
      showTimer.current = setTimeout(() => {
        if (target.current) {
          shownAt.current = Date.now();
          setLoading(true);
        }
      }, 220);
      router.push(href);
    },
    [pathname, router]
  );

  useEffect(() => {
    if (!target.current) return;
    if (pathname !== target.current && !pathname.startsWith(target.current)) return;
    // đã tới trang đích: huỷ hẹn giờ hiện màn hình chờ; nếu đã hiện thì giữ tối thiểu 300ms cho khỏi chớp
    target.current = null;
    if (showTimer.current) clearTimeout(showTimer.current);
    if (!loading) return;
    const t = setTimeout(() => setLoading(false), Math.max(0, 300 - (Date.now() - shownAt.current)));
    return () => clearTimeout(t);
  }, [pathname, loading]);

  // tải sẵn mã các trang chính để bấm thanh điều hướng là mở ngay
  useEffect(() => {
    const id = setTimeout(() => ["/", "/dictionary", "/flashcards", "/exercises", "/polish"].forEach((h) => router.prefetch(h)), 1200);
    return () => clearTimeout(id);
  }, [router]);
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setLoading(false), 6000);
    return () => clearTimeout(t);
  }, [loading]);

  const openChat = useCallback((prefill?: string) => setChatRequest({ text: prefill || "", n: Date.now() }), []);


  return (
    <Ctx.Provider
      value={{ user, userLoaded, refreshUser, demo, aiReady, googleAuth, toast, navigate, navNonce, chatIdiom, setChatIdiom, openChat, chatRequest, soundOn, toggleSound, streak }}
    >
      {/* Chuyển động mặc định: nhanh, theo nhịp bậc kiểu pixel, không nảy; tôn trọng prefers-reduced-motion */}
      <MotionConfig reducedMotion="user" transition={{ duration: 0.16, ease: (p: number) => Math.floor(p * 4) / 4 }}>
      {children}
      <GlobalLoading active={loading} />
      {/* Điều khoản chỉ hỏi MỘT lần: khi lần đầu mở trang đăng nhập / đăng ký (đã đồng ý thì không hiện lại) */}
      <ConsentGate enabled={pathname === "/login" || pathname === "/signup"} />
      <div className="pointer-events-none fixed left-1/2 top-20 z-[200] flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`animate-pop pointer-events-auto flex items-center gap-2 rounded-sm border-3 border-black px-5 py-2.5 text-sm font-bold text-ink shadow-[4px_4px_0_#000] ${
              t.kind === "success" ? "bg-kelp" : t.kind === "error" ? "bg-reef" : "bg-white"
            }`}
          >
            <Icon n={t.kind === "success" ? "check" : t.kind === "error" ? "warning" : "info"} />
            {t.text}
          </div>
        ))}
      </div>
      </MotionConfig>
    </Ctx.Provider>
  );
}

/** Bọc nội dung trang: đổi key khi bấm lại tab hiện tại -> trang về trạng thái gốc */
export function PageShell({ children }: { children: ReactNode }) {
  const { navNonce } = useApp();
  return <div key={navNonce}>{children}</div>;
}

export default function AppProvider({ children }: { children: ReactNode }) {
  return (
    <LangProvider>
      <Inner>{children}</Inner>
    </LangProvider>
  );
}
