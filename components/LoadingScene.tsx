"use client";

import { motion } from "framer-motion";

const stepEase = (n: number) => (t: number) => Math.floor(t * n) / n;

/**
 * Cảnh chờ dùng chung toàn web: thuyền 3 bạn câu cá (ảnh nhóm gửi) lắc lư trên sóng pixel,
 * khung chữ trạng thái + khối vuông nhấp nháy. Dùng cho màn chờ chuyển trang và màn chờ của Nâng tầm câu chữ.
 */
export default function LoadingScene({ text, inline = false }: { text: string; inline?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center overflow-hidden bg-[#7EC8FF] ${inline ? "h-full w-full" : ""}`}>
      <div className={`relative w-full ${inline ? "h-44 sm:h-52" : "h-60"}`}>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-primary" />
        <div className="sea-surface absolute inset-x-0 bottom-14" />
        <motion.div
          className={`absolute bottom-6 left-0 ${inline ? "w-44 sm:w-56" : "w-56 sm:w-72"}`}
          initial={inline ? { left: "-30%" } : { x: "-35vw" }}
          animate={inline ? { left: ["-30%", "100%"] } : { x: "38vw" }}
          exit={inline ? undefined : { x: "120vw", transition: { duration: 0.6, ease: stepEase(6) } }}
          transition={inline ? { duration: 5, repeat: Infinity, ease: stepEase(50) } : { duration: 2.6, ease: stepEase(26) }}
        >
          <motion.div animate={{ rotate: [-4, 4, -4], y: [0, 6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: stepEase(4) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/loading-boat.png" alt="" className="w-full select-none" draggable={false} />
          </motion.div>
        </motion.div>
      </div>
      <p className={`rounded-sm border-3 border-black bg-white px-4 py-2 text-center font-black text-ink shadow-[4px_4px_0_#000] ${inline ? "mx-4 mt-4 text-base" : "mt-6 text-lg"}`}>{text}</p>
      <div className="px-loader mt-4 mb-2" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
