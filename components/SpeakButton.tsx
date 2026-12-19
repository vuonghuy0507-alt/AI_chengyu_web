"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import { lsGet, lsSet, speak } from "@/lib/client";
import { Icon } from "@/components/pixel/Pixel";
import Portal from "@/components/Portal";

/**
 * Nút phát âm dùng chung toàn web — giọng đọc mặc định của trình duyệt, chọn giọng nữ / nam.
 * - Máy tính: rê chuột vào nút -> hiện 2 lựa chọn "Giọng nữ" / "Giọng nam" (giữ nguyên khi đưa chuột vào menu).
 *   Bấm thẳng vào nút -> đọc bằng giọng đã chọn gần nhất.
 * - Điện thoại: chạm -> đọc ngay + hiện menu để đổi giọng.
 */
export type Voice = "female" | "male";
const KEY = "chengyu:voice";

const listeners = new Set<(id: string | null) => void>();
let playingId: string | null = null;
const setPlaying = (id: string | null) => {
  playingId = id;
  listeners.forEach((f) => f(id));
};

/** Đọc tiếng Trung bằng giọng mặc định của trình duyệt, theo giọng nữ / nam đã chọn */
export function playChinese(text: string, voice?: Voice, id = text) {
  const v: Voice = voice || lsGet<Voice>(KEY, "female");
  const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
  // một số trình duyệt nạp danh sách giọng chậm -> đợi 1 nhịp
  if (synth && !synth.getVoices().length) {
    let fired = false;
    const once = () => {
      if (fired) return;
      fired = true;
      synth.removeEventListener?.("voiceschanged", once);
      playChinese(text, v, id);
    };
    synth.addEventListener?.("voiceschanged", once);
    setTimeout(once, 400);
    return;
  }
  setPlaying(id);
  speak(text, "zh-CN", v);
  // tắt trạng thái "đang đọc" khi xong
  const t = setInterval(() => {
    if (!synth?.speaking) {
      clearInterval(t);
      if (playingId === id) setPlaying(null);
    }
  }, 250);
}

export default function SpeakButton({
  text,
  className,
  label,
  children,
}: {
  text: string;
  className?: string;
  label?: string;
  children?: ReactNode;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState<Voice>("female");
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement | null>(null);
  const menu = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useRef(`sp-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => setVoice(lsGet<Voice>(KEY, "female")), []);
  useEffect(() => {
    const f = (p: string | null) => setBusy(p === id);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, [id]);

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const up = r.bottom + 120 > window.innerHeight;
    const x = Math.min(Math.max(r.left + r.width / 2, 92), window.innerWidth - 92);
    setPos({ x, y: up ? r.top : r.bottom, up });
  };
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const show = () => {
    cancel();
    place();
    setOpen(true);
  };
  const hide = () => {
    cancel();
    timer.current = setTimeout(() => setOpen(false), 260);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const tg = e.target as Node;
      if (!btn.current?.contains(tg) && !menu.current?.contains(tg)) setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);
  useEffect(() => cancel, []);

  const choose = (v: Voice) => {
    setVoice(v);
    lsSet(KEY, v);
    setOpen(false);
    playChinese(text, v, id);
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label || t("d.listen")}
        title={label || t("d.listen")}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
        onClick={(e) => {
          e.stopPropagation();
          playChinese(text, voice, id);
          // điện thoại / bàn phím: hiện menu đổi giọng
          if (!window.matchMedia("(hover: hover)").matches) show();
        }}
        className={className}
      >
        <span className={busy ? "opacity-60" : undefined}>{children ?? <Icon n="volume" />}</span>
      </button>
      {open && pos && (
        <Portal>
          <div
            ref={menu}
            role="menu"
            onPointerEnter={(e) => e.pointerType === "mouse" && cancel()}
            onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
            style={{ left: pos.x, top: pos.y, transform: `translate(-50%, ${pos.up ? "-100%" : "0"})` }}
            className={`fixed z-[400] w-44 ${pos.up ? "pb-2" : "pt-2"}`}
          >
            <div className="animate-pop rounded-sm border-3 border-black bg-white p-1.5 text-left font-sans text-sm text-ink shadow-[4px_4px_0_#000]">
              {(["female", "male"] as const).map((v) => (
                <button
                  key={v}
                  role="menuitemradio"
                  aria-checked={voice === v}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    choose(v);
                  }}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-sm px-2.5 py-2 font-bold ${voice === v ? "bg-buoy" : "hover:bg-secondary"}`}
                >
                  <Icon n="volume" />
                  <span className="flex-1">{v === "female" ? t("voice.female") : t("voice.male")}</span>
                  {voice === v && <Icon n="check" />}
                </button>
              ))}
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
