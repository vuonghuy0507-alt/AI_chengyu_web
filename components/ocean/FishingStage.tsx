"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { RealFish } from "./SeaLife";

export type Pose = "idle" | "cast" | "wait" | "bite" | "reel" | "hold";

/* Hệ tọa độ: viewBox 900x520, mặt nước ở y = 400 */
const HAND = { x: 452, y: 250 };
const ROD_LEN = 250;
const ROD_BASE_ANGLE = (-52 * Math.PI) / 180; // cần hướng lên phải
const BOBBER = { x: 760, y: 402 };

/** Bác ngư dân (đội nón lá, râu bạc, áo gile nâu) đứng trên thuyền gỗ */
export function Fisherman({ talking = false }: { talking?: boolean }) {
  return (
    <g>
      <defs>
        <linearGradient id="fm-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F5C9A0" />
          <stop offset="1" stopColor="#D9A274" />
        </linearGradient>
        <linearGradient id="fm-vest" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8B5E34" />
          <stop offset="1" stopColor="#5B3A1E" />
        </linearGradient>
        <linearGradient id="fm-shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E2E8F0" />
          <stop offset="1" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id="fm-hat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FDE68A" />
          <stop offset="1" stopColor="#CA8A04" />
        </linearGradient>
      </defs>
      {/* chân + quần xắn */}
      <path d="M392 352 L386 300 L404 300 L410 352 Z" fill="#334155" />
      <path d="M418 352 L420 300 L438 300 L436 352 Z" fill="#1E293B" />
      <ellipse cx="398" cy="355" rx="13" ry="5" fill="#3F2A16" />
      <ellipse cx="428" cy="355" rx="13" ry="5" fill="#3F2A16" />
      {/* thân áo + gile */}
      <path d="M380 304 C376 258 388 222 412 214 C436 222 450 258 446 304 Z" fill="url(#fm-shirt)" />
      <path d="M382 304 C380 262 390 232 404 222 L412 300 Z" fill="url(#fm-vest)" />
      <path d="M444 304 C446 262 436 232 420 222 L414 300 Z" fill="url(#fm-vest)" />
      <path d="M378 300 L448 300 L446 310 L380 310 Z" fill="#3F2A16" />
      {/* cánh tay trái (đỡ cần) */}
      <path d="M392 236 C376 252 380 268 404 262 C420 258 436 256 452 252" stroke="url(#fm-shirt)" strokeWidth="15" fill="none" strokeLinecap="round" />
      <circle cx="452" cy="251" r="8" fill="url(#fm-skin)" />
      {/* cổ + đầu */}
      <rect x="405" y="196" width="14" height="18" rx="6" fill="url(#fm-skin)" />
      <ellipse cx="412" cy="182" rx="22" ry="24" fill="url(#fm-skin)" />
      <ellipse cx="392" cy="184" rx="4" ry="6" fill="#D9A274" />
      {/* râu bạc + ria */}
      <path d="M394 190 C396 212 428 212 430 190 C424 200 400 200 394 190 Z" fill="#E5E7EB" />
      <path d="M402 189 C408 184 416 184 422 189 C416 192 408 192 402 189 Z" fill="#CBD5E1" />
      {talking && <ellipse cx="412" cy="196" rx="4" ry="2.5" fill="#7C2D12" />}
      {/* mắt hiền + lông mày */}
      <path d="M401 178 q4 -3 8 0" stroke="#3F2A16" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M416 178 q4 -3 8 0" stroke="#3F2A16" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M400 171 l9 -2 M416 169 l9 2" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="400" cy="186" rx="4" ry="2.5" fill="#F87171" opacity=".35" />
      <ellipse cx="425" cy="186" rx="4" ry="2.5" fill="#F87171" opacity=".35" />
      {/* nón lá có bóng đổ */}
      <ellipse cx="412" cy="166" rx="50" ry="9" fill="#000" opacity=".12" />
      <path d="M358 162 L412 118 L466 162 Q412 172 358 162 Z" fill="url(#fm-hat)" />
      <path d="M380 158 L412 118 M398 162 L412 118 M426 162 L412 118 M444 158 L412 118" stroke="#A16207" strokeOpacity=".45" strokeWidth="1.5" />
      <path d="M358 162 Q412 172 466 162" stroke="#A16207" strokeWidth="2" fill="none" />
    </g>
  );
}

/** Thuyền gỗ nhỏ có ván, mạn, đèn lồng và lưới */
export function WoodenBoat() {
  return (
    <g>
      <defs>
        <linearGradient id="bt-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A0703F" />
          <stop offset="1" stopColor="#5B3A1E" />
        </linearGradient>
        <linearGradient id="bt-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D4A373" />
          <stop offset="1" stopColor="#9C6B3C" />
        </linearGradient>
      </defs>
      {/* bóng dưới nước */}
      <ellipse cx="400" cy="420" rx="230" ry="14" fill="#082F49" opacity=".35" />
      {/* thân thuyền */}
      <path d="M170 350 Q172 344 186 344 L620 344 Q636 344 640 352 Q610 420 520 428 L290 428 Q200 420 170 350 Z" fill="url(#bt-hull)" />
      {[372, 392, 410].map((y) => (
        <path key={y} d={`M${186 + (y - 350) * 0.9} ${y} L${624 - (y - 350) * 0.9} ${y}`} stroke="#3F2A16" strokeOpacity=".45" strokeWidth="2" />
      ))}
      <path d="M166 342 L644 342 L640 354 L172 354 Z" fill="url(#bt-rim)" />
      {/* lưới */}
      <path d="M220 342 C230 318 270 316 286 342 Z" fill="#94A3B8" opacity=".85" />
      <path d="M228 336 L278 336 M236 328 L270 328 M246 342 L252 322 M262 342 L258 322" stroke="#475569" strokeWidth="1.3" />
      {/* cột đèn lồng */}
      <path d="M600 344 L600 240" stroke="#5B3A1E" strokeWidth="6" />
      <path d="M600 246 L622 246" stroke="#5B3A1E" strokeWidth="4" />
      <rect x="612" y="250" width="20" height="26" rx="6" fill="#DC2626" />
      <rect x="616" y="256" width="12" height="14" rx="4" fill="#FDE68A" opacity=".9" />
    </g>
  );
}

/**
 * Sân khấu câu cá: thuyền + ngư dân + cần câu có động tác (thả cần / giật / kéo) + dây + phao + cá mắc câu.
 */
export default function FishingStage({ pose, className = "", showHooked = false }: { pose: Pose; className?: string; showHooked?: boolean }) {
  const rot = useMotionValue(0);
  useEffect(() => {
    const seq: Record<Pose, { to: number[]; dur: number; repeat?: number }> = {
      idle: { to: [0, -3, 0], dur: 3, repeat: Infinity },
      cast: { to: [0, -38, 22, 4], dur: 0.9 },
      wait: { to: [4, 1, 4], dur: 2.4, repeat: Infinity },
      bite: { to: [4, 14, 6, 16, 8], dur: 0.7 },
      reel: { to: [-6, -22, -10, -26, -8], dur: 1.1, repeat: Infinity },
      hold: { to: [-6, -42], dur: 0.5 },
    };
    const s = seq[pose];
    const c = animate(rot, s.to, { duration: s.dur, repeat: s.repeat ?? 0, ease: "easeInOut" });
    return () => c.stop();
  }, [pose, rot]);

  const tipX = useTransform(rot, (r) => HAND.x + ROD_LEN * Math.cos(ROD_BASE_ANGLE + (r * Math.PI) / 180));
  const tipY = useTransform(rot, (r) => HAND.y + ROD_LEN * Math.sin(ROD_BASE_ANGLE + (r * Math.PI) / 180));
  const lineOut = pose !== "idle" && pose !== "hold";
  const line = useTransform([tipX, tipY], ([x, y]) => {
    const tx = x as number;
    const ty = y as number;
    if (!lineOut) return `M ${tx} ${ty} L ${tx} ${ty + 40}`;
    const tight = pose === "bite" || pose === "reel";
    const cx = (tx + BOBBER.x) / 2 + (tight ? 0 : 10);
    const cy = Math.max(ty, BOBBER.y) - (tight ? 40 : -30);
    return `M ${tx} ${ty} Q ${cx} ${cy} ${BOBBER.x} ${BOBBER.y}`;
  });

  return (
    <svg viewBox="0 0 900 520" className={`overflow-visible ${className}`} aria-hidden>
      <motion.g animate={{ y: [0, 6, 0], rotate: [-1.2, 1.2, -1.2] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }} style={{ transformOrigin: "400px 400px", transformBox: "view-box" }}>
        <WoodenBoat />
        <Fisherman />
        {/* cần câu */}
        <motion.line x1={HAND.x - 24} y1={HAND.y + 26} x2={tipX} y2={tipY} stroke="#5B3A1E" strokeWidth="6" strokeLinecap="round" />
        <circle cx={HAND.x - 8} cy={HAND.y + 10} r="7" fill="#94A3B8" stroke="#475569" strokeWidth="2" />
        {/* tay phải quay guồng */}
        <motion.path
          d={`M392 238 C402 262 420 270 ${HAND.x - 8} ${HAND.y + 12}`}
          stroke="#CBD5E1"
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
          animate={pose === "reel" ? { rotate: [0, 8, -4, 8, 0] } : { rotate: 0 }}
          transition={{ duration: 0.6, repeat: pose === "reel" ? Infinity : 0 }}
          style={{ transformOrigin: "392px 238px", transformBox: "view-box" }}
        />
      </motion.g>
      {/* dây câu (ngoài nhóm thuyền để đầu dây bám phao trên mặt nước) */}
      <motion.path d={line} stroke="#F1F5F9" strokeWidth="1.6" fill="none" opacity=".9" />
      {lineOut && (
        <motion.g
          animate={pose === "bite" || pose === "reel" ? { y: [0, 10, 2, 12, 0], x: [0, -4, 3, -2, 0] } : { y: [0, 3, 0] }}
          transition={{ duration: pose === "wait" ? 2 : 0.5, repeat: Infinity }}
        >
          <circle cx={BOBBER.x} cy={BOBBER.y - 4} r="8" fill="#EF4444" />
          <path d={`M${BOBBER.x - 8} ${BOBBER.y - 4} A8 8 0 0 0 ${BOBBER.x + 8} ${BOBBER.y - 4} Z`} fill="#fff" />
          {(pose === "bite" || pose === "reel") && (
            <circle cx={BOBBER.x} cy={BOBBER.y + 2} r="14" fill="none" stroke="#fff" strokeWidth="2">
              <animate attributeName="r" from="10" to="44" dur="0.9s" repeatCount="indefinite" />
              <animate attributeName="opacity" from=".8" to="0" dur="0.9s" repeatCount="indefinite" />
            </circle>
          )}
        </motion.g>
      )}
      {/* cá mắc câu vùng vẫy dưới nước */}
      {showHooked && (
        <motion.g
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: [30, 18, 26, 14], opacity: 1, rotate: [-12, 10, -8, 12] }}
          transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror" }}
          style={{ transformOrigin: `${BOBBER.x}px ${BOBBER.y + 40}px`, transformBox: "view-box" }}
        >
          <svg x={BOBBER.x - 50} y={BOBBER.y + 10} width="100" height="50" viewBox="0 0 120 60">
            <RealFish body={["#FDE68A", "#D97706"]} />
          </svg>
        </motion.g>
      )}
    </svg>
  );
}
