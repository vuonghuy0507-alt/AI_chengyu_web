/* Bộ minh họa trang trí — vẽ lại bằng pixel art viền đen (giữ nguyên tên & tham số các hàm cũ). */
import { Sprite } from "./pixel/Pixel";

/** Bong bóng pixel nổi lên — chỉ chạy trong dải hẹp sát mép phải của khối, không đè lên vùng chữ */
export function Bubbles({ count = 14, className = "" }: { count?: number; className?: string }) {
  const n = Math.min(count, 4);
  const items = Array.from({ length: n }, (_, i) => ({
    size: 8 + (i % 2) * 4,
    duration: 7 + ((i * 5) % 6),
    delay: (i * 1.7) % 6,
  }));
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-y-0 right-1 z-0 w-3 overflow-hidden ${className}`}>
      {items.map((b, i) => (
        <span key={i} className="animate-bubble absolute -bottom-4 left-0" style={{ width: b.size, height: b.size, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}>
          <Sprite name="bubble" className="h-full w-full" />
        </span>
      ))}
    </div>
  );
}

/** Dải sóng pixel chạy ngang */
export function WaveStrip({ className = "", duration = 16, height = 16, flip = false }: { className?: string; fill?: string; duration?: number; height?: number; flip?: boolean }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 px-wave ${className}`}
      style={{ height, backgroundSize: `${height * 4}px ${height}px`, animationDuration: `${duration / 4}s`, transform: flip ? "scaleY(-1)" : undefined }}
    />
  );
}

export function Dolphin({ className = "" }: { className?: string; color?: string }) {
  return <Sprite name="dolphin" className={className} />;
}

export function Starfish({ className = "" }: { className?: string; color?: string }) {
  return <Sprite name="starfish" className={className} />;
}

export function Shell({ className = "" }: { className?: string; color?: string }) {
  return <Sprite name="iShell" className={className} />;
}

/** (giữ tên cũ) linh vật — nay là cá nóc pixel */
export function OctoMascot({ className = "" }: { className?: string }) {
  return <Sprite name="puffer" className={className} />;
}

export function Fish({ className = "" }: { className?: string; body?: string; fin?: string }) {
  return <Sprite name="fishYellow" className={className} />;
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Sprite name="iSail" className="h-10 w-10" />
      <div>
        <div className="font-han text-xl font-bold tracking-[0.06em] text-white">成语之洋</div>
        <div className="text-[10px] font-black uppercase tracking-[0.25em] text-secondary">Chengyu Ocean</div>
      </div>
    </div>
  );
}
