"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LangProvider } from "@/lib/i18n";
import OceanLoader from "./OceanLoader";

export interface Me {
  id: string;
  email: string;
  name: string;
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

interface AppCtx {
  user: Me | null;
  userLoaded: boolean;
  demo: boolean;
  aiReady: boolean;
  toast: (text: string, kind?: ToastKind) => void;
  navigate: (href: string) => void;
  chatIdiom: ChatIdiom | null;
  setChatIdiom: (i: ChatIdiom | null) => void;
  openChat: (prefill?: string) => void;
  chatRequest: { text: string; n: number } | null;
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
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [chatIdiom, setChatIdiom] = useState<ChatIdiom | null>(null);
  const [chatRequest, setChatRequest] = useState<{ text: string; n: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const navStart = useRef(0);
  const target = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user || null);
        setDemo(!!d.demo);
        setAiReady(!!d.ai);
      })
      .catch(() => {})
      .finally(() => setUserLoaded(true));
  }, [pathname === "/login"]); // eslint-disable-line react-hooks/exhaustive-deps

  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  // Chuyển trang kèm màn hình chờ "成风破浪，语你前行"
  const navigate = useCallback(
    (href: string) => {
      const path = href.split("?")[0];
      if (path === pathname && !href.includes("?")) return;
      navStart.current = Date.now();
      target.current = path;
      setLoading(true);
      router.push(href);
    },
    [pathname, router]
  );

  useEffect(() => {
    if (!loading) return;
    if (target.current && pathname !== target.current && !pathname.startsWith(target.current)) return;
    const wait = Math.max(0, 1100 - (Date.now() - navStart.current));
    const t = setTimeout(() => setLoading(false), wait);
    return () => clearTimeout(t);
  }, [pathname, loading]);

  // Chốt an toàn: không bao giờ kẹt màn hình chờ
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setLoading(false), 6000);
    return () => clearTimeout(t);
  }, [loading]);

  const openChat = useCallback((prefill?: string) => {
    setChatRequest({ text: prefill || "", n: Date.now() });
  }, []);

  return (
    <Ctx.Provider
      value={{ user, userLoaded, demo, aiReady, toast, navigate, chatIdiom, setChatIdiom, openChat, chatRequest }}
    >
      {children}
      {loading && <OceanLoader overlay />}
      <div className="pointer-events-none fixed left-1/2 top-20 z-[200] flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`animate-pop pointer-events-auto flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-xl ${
              t.kind === "success"
                ? "bg-gradient-to-r from-sea-600 to-cyan-500 text-white"
                : t.kind === "error"
                  ? "bg-gradient-to-r from-coral-dark to-coral text-white"
                  : "glass text-sea-900"
            }`}
          >
            <span>{t.kind === "success" ? "🐬" : t.kind === "error" ? "🦀" : "🐚"}</span>
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export default function AppProvider({ children }: { children: ReactNode }) {
  return (
    <LangProvider>
      <Inner>{children}</Inner>
    </LangProvider>
  );
}
