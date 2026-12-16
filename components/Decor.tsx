/* Bộ minh họa trang trí — vẽ lại bằng pixel art viền đen (giữ nguyên tên & tham số các hàm cũ). */
import { Sprite } from "./pixel/Pixel";

/** Bong bóng pixel nổi lên */
export function Bubbles({ count = 14, className = "" }: { count?: number; className?: string }) {
  const items = Array.from({ length: count }, (_, i) => ({
    left: `${(i * 97) % 100}%`,
    size: 10 + ((i * 13) % 4) * 4,
    duration: 9 + ((i * 7) % 9),
    delay: ((i * 37) % 100) / 10 % 8,
  }));
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {items.map((b, i) => (
        <span key={i} className="animate-bubble absolute -bottom-6" style={{ left: b.left, width: b.size, height: b.size, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}>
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
        <div className="font-han text-xl font-black tracking-widest text-white [text-shadow:2px_2px_0_#000]">成语之洋</div>
        <div className="text-[10px] font-black uppercase tracking-[0.25em] text-secondary">Chengyu Ocean</div>
      </div>
    </div>
  );
}
