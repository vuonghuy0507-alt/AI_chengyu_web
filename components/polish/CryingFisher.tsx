import { Sprite } from "../pixel/Pixel";

/** Bác ngư dân khóc vì chưa câu được cá (trạng thái rỗng) — pixel art: bán thân + cần câu với dây trống + nước mắt rơi */
export default function CryingFisher({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden>
      <svg viewBox="0 0 240 220" className="absolute inset-0 h-full w-full" shapeRendering="crispEdges">
        {/* mặt nước pixel */}
        <rect x="0" y="196" width="240" height="24" fill="#00D4FF" stroke="#000" strokeWidth="3" />
        <path d="M10 196h20v-6h20v6M90 196h20v-6h20v6M170 196h20v-6h20v6" fill="#FFFFFF" stroke="#000" strokeWidth="3" />
        {/* cần câu + dây trống */}
        <line x1="150" y1="150" x2="215" y2="44" stroke="#000" strokeWidth="11" />
        <line x1="150" y1="150" x2="215" y2="44" stroke="#A86B35" strokeWidth="5" />
        <path d="M215 44 V190" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="6 4" />
        <path d="M209 186h12v8h-12z" fill="none" stroke="#000" strokeWidth="3" />
      </svg>
      <div className="absolute left-[18%] top-[14%] w-[48%]">
        <Sprite name="fisherCry" className="h-auto w-full" />
        {/* giọt nước mắt rơi */}
        {[30, 62].map((l, i) => (
          <span key={l} className="absolute h-2 w-2 border border-black bg-secondary" style={{ left: `${l}%`, top: "70%", animation: `bob 1.2s steps(3) ${i * 0.3}s infinite` }} />
        ))}
      </div>
    </div>
  );
}
