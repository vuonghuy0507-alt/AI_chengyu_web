"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { api } from "@/lib/client";

import { Icon } from "@/components/pixel/Pixel";
import Portal from "@/components/Portal";
/** Khung viết tay chữ Hán — nhận dạng bằng Gemini */
export default function HandwritingPad({ onPick, onClose }: { onPick: (s: string) => void; onClose: () => void }) {
  const { t } = useLang();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cands, setCands] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const reset = () => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    setDirty(false);
    setCands([]);
  };
  useEffect(reset, []);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 300, y: ((e.clientY - r.top) / r.height) * 300 };
  };
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = pos(e);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const p = pos(e);
    const ctx = canvas.current!.getContext("2d")!;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    setDirty(true);
  };
  const up = () => {
    drawing.current = false;
    last.current = null;
  };

  const recognize = async () => {
    if (!canvas.current || !dirty) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ candidates: string[] }>("/api/handwriting", { json: { image: canvas.current.toDataURL("image/png") } });
      setCands(r.candidates);
      if (!r.candidates.length) setErr(t("hw.none"));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/80 p-4" onClick={onClose}>
      <div className="glass animate-pop w-full max-w-sm rounded-sm p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-bold text-sea-800"><Icon n="pencil" /> {t("search.hand")}</p>
          <button onClick={onClose} className="rounded-sm px-2 text-xl text-sea-700">×</button>
        </div>
        <canvas
          ref={canvas}
          width={300}
          height={300}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
          className="mizige aspect-square w-full touch-none rounded-sm"
        />
        <div className="mt-3 flex gap-2">
          <button onClick={reset} className="nb-press shadow-[3px_3px_0_#000] flex-1 rounded-sm bg-white py-2 text-sm font-semibold text-sea-700 border-2 border-black"><Icon n="eraser" /> {t("hw.clear")}</button>
          <button onClick={recognize} disabled={!dirty || busy} className="ai-badge flex-1 rounded-sm py-2 text-sm font-bold disabled:opacity-50">
            {busy ? "..." : <><Icon n="sparkles" /> {t("hw.recognize")}</>}
          </button>
        </div>
        {err && <p className="mt-2 text-center text-xs text-red-700">{err}</p>}
        {cands.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {cands.map((c) => (
              <button
                key={c}
                onClick={() => { onPick(c); reset(); }}
                className="nb-press font-han min-w-12 rounded-sm bg-white px-3 py-2 text-2xl font-bold text-sea-800 shadow hover:bg-sea-100 border-2 border-black"
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
    </Portal>
  );
}
