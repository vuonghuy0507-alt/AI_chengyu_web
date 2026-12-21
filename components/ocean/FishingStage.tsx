"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { SpriteG } from "../pixel/Pixel";

export type Pose = "idle" | "cast" | "wait" | "bite" | "reel" | "hold";

/* Hệ tọa độ giữ như cũ: viewBox 900x520, mặt nước ở y = 400.
   Ngư dân + thuyền là một sprite pixel (96x66 ô), mỗi ô = 6 đơn vị; mép nước ở hàng 55 của sprite. */
const PX = 6;
const BOAT = { x: 120, y: 400 - 55 * PX };
const HAND = { x: BOAT.x + 58 * PX, y: BOAT.y + 38 * PX };
const ROD_LEN = 260;
const ROD_BASE_ANGLE = (-52 * Math.PI) / 180; // cần hướng lên phải
const BOBBER = { x: 760, y: 402 };

/** Bác ngư dân đội nón rơm cười tươi trên thuyền gỗ (đèn lồng, phao cứu sinh, thùng cá) — pixel art */
export function Fisherman() {
  return <SpriteG name="fisherBoat" x={BOAT.x} y={BOAT.y} px={PX} />;
}
/** Giữ export cũ: thuyền đã nằm chung sprite với ngư dân */
export function WoodenBoat() {
  return null;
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

  // cần câu đi theo nấc 2° cho cảm giác khung hình pixel
  const step = (r: number) => Math.round(r / 2) * 2;
  const tipX = useTransform(rot, (r) => Math.round(HAND.x + ROD_LEN * Math.cos(ROD_BASE_ANGLE + (step(r) * Math.PI) / 180)));
  const tipY = useTransform(rot, (r) => Math.round(HAND.y + ROD_LEN * Math.sin(ROD_BASE_ANGLE + (step(r) * Math.PI) / 180)));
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
  const buttX = HAND.x - 28;
  const buttY = HAND.y + 30;

  return (
    <svg viewBox="0 0 900 520" className={`overflow-visible ${className}`} aria-hidden shapeRendering="crispEdges">
      {/* thuyền dập dềnh theo nhịp pixel */}
      <motion.g
        animate={{ y: [0, 7, 0, -7, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: (t) => Math.floor(t * 6) / 6 }}
      >
        {/* bóng thuyền dưới nước */}
        <rect x={BOAT.x + 10 * PX} y={404} width={76 * PX} height={PX * 1.5} fill="#0B3D91" opacity=".45" />
        <Fisherman />
        {/* cần câu: viền đen + thân nâu */}
        <motion.line x1={buttX} y1={buttY} x2={tipX} y2={tipY} stroke="#000" strokeWidth="13" strokeLinecap="square" />
        <motion.line x1={buttX} y1={buttY} x2={tipX} y2={tipY} stroke="#A86B35" strokeWidth="6" strokeLinecap="square" />
        {/* guồng quay */}
        <motion.g
          animate={pose === "reel" ? { rotate: [0, 90, 180, 270, 360] } : { rotate: 0 }}
          transition={{ duration: 0.6, repeat: pose === "reel" ? Infinity : 0, ease: (t) => Math.floor(t * 4) / 4 }}
          style={{ transformOrigin: `${HAND.x - 10}px ${HAND.y + 16}px`, transformBox: "view-box" }}
        >
          <rect x={HAND.x - 19} y={HAND.y + 7} width="18" height="18" fill="#DCE3EA" stroke="#000" strokeWidth="4" />
          <rect x={HAND.x - 12} y={HAND.y + 14} width="4" height="4" fill="#000" />
        </motion.g>
      </motion.g>
      {/* dây câu (ngoài nhóm thuyền để đầu dây bám phao trên mặt nước) */}
      <motion.path d={line} stroke="#FFFFFF" strokeWidth="3" strokeDasharray="6 4" fill="none" />
      {lineOut && (
        <motion.g
          animate={pose === "bite" || pose === "reel" ? { y: [0, 10, 2, 12, 0], x: [0, -4, 3, -2, 0] } : { y: [0, 4, 0] }}
          transition={{ duration: pose === "wait" ? 2 : 0.5, repeat: Infinity, ease: (t) => Math.floor(t * 4) / 4 }}
        >
          {/* phao pixel đỏ – trắng */}
          <rect x={BOBBER.x - 10} y={BOBBER.y - 16} width="20" height="10" fill="#E63946" stroke="#000" strokeWidth="4" />
          <rect x={BOBBER.x - 10} y={BOBBER.y - 6} width="20" height="10" fill="#FFFFFF" stroke="#000" strokeWidth="4" />
          <rect x={BOBBER.x - 2} y={BOBBER.y - 24} width="4" height="8" fill="#000" />
          {(pose === "bite" || pose === "reel") &&
            [0, 0.45].map((d) => (
              <rect key={d} x={BOBBER.x - 20} y={BOBBER.y - 2} width="40" height="10" fill="none" stroke="#FFFFFF" strokeWidth="4">
                <animate attributeName="x" values={`${BOBBER.x - 20};${BOBBER.x - 34};${BOBBER.x - 48};${BOBBER.x - 62}`} dur="0.9s" begin={`${d}s`} calcMode="discrete" repeatCount="indefinite" />
                <animate attributeName="width" values="40;68;96;124" dur="0.9s" begin={`${d}s`} calcMode="discrete" repeatCount="indefinite" />
                <animate attributeName="opacity" values="1;.7;.4;0" dur="0.9s" begin={`${d}s`} calcMode="discrete" repeatCount="indefinite" />
              </rect>
            ))}
        </motion.g>
      )}
      {/* cá mắc câu vùng vẫy dưới nước */}
      {showHooked && (
        <motion.g
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: [30, 18, 26, 14], opacity: 1, rotate: [-12, 10, -8, 12] }}
          transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror", ease: (t) => Math.floor(t * 4) / 4 }}
          style={{ transformOrigin: `${BOBBER.x}px ${BOBBER.y + 40}px`, transformBox: "view-box" }}
        >
          <SpriteG name="fishYellow" x={BOBBER.x - 45} y={BOBBER.y + 12} px={5} />
        </motion.g>
      )}
    </svg>
  );
}
