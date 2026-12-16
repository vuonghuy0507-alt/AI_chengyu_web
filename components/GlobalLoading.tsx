"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import { Fisherman, WoodenBoat } from "./ocean/FishingStage";

/** Bạn học nữ (tóc buộc) */
function StudentGirl({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-18 352 C-22 316 -12 290 0 286 C12 290 22 316 18 352 Z" fill="#0EA5E9" />
      <rect x="-6" y="270" width="12" height="16" rx="5" fill="#F5C9A0" />
      <ellipse cx="0" cy="256" rx="18" ry="19" fill="#F5C9A0" />
      <path d="M-19 256 C-20 232 20 230 19 254 C10 242 -8 242 -19 256 Z" fill="#1F2937" />
      <path d="M17 246 C30 250 32 266 24 276 C22 264 20 256 15 252 Z" fill="#1F2937" />
      <circle cx="-6" cy="258" r="2.2" fill="#1F2937" />
      <circle cx="7" cy="258" r="2.2" fill="#1F2937" />
      <path d="M-4 266 q4 3 8 0" stroke="#9A3412" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M14 300 C26 290 30 278 28 270" stroke="#0EA5E9" strokeWidth="9" fill="none" strokeLinecap="round" />
      <circle cx="28" cy="268" r="5" fill="#F5C9A0" />
    </g>
  );
}
/** Bạn học nam (đội mũ lưỡi trai, cầm sách) */
function StudentBoy({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-19 352 C-22 314 -12 290 0 286 C12 290 22 314 19 352 Z" fill="#F59E0B" />
      <rect x="-6" y="270" width="12" height="16" rx="5" fill="#E8B48A" />
      <ellipse cx="0" cy="256" rx="18" ry="19" fill="#E8B48A" />
      <path d="M-19 252 C-18 234 18 232 19 250 Z" fill="#0369A1" />
      <path d="M8 248 L32 252 L10 254 Z" fill="#0369A1" />
      <circle cx="-6" cy="259" r="2.2" fill="#1F2937" />
      <circle cx="7" cy="259" r="2.2" fill="#1F2937" />
      <path d="M-4 267 q4 3 8 0" stroke="#9A3412" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <rect x="-30" y="296" width="22" height="16" rx="2" fill="#fff" stroke="#0369A1" strokeWidth="2" transform="rotate(-12 -19 304)" />
    </g>
  );
}

/** Loading toàn web: thuyền 3 người lắc lư trên sóng từ trái sang phải; tải xong thì thuyền lướt đi */
export default function GlobalLoading({ active }: { active: boolean }) {
  const { t } = useLang();
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="global-loading"
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[150] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-sky-500/85 via-sky-600/80 to-sea-900/90 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.3 } }}
        >
          <div className="relative h-56 w-full">
            {/* sóng */}
            <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="animate-wave absolute bottom-0 left-0 h-20 w-[200%]" style={{ animationDuration: "5s" }}>
              <path d="M0 40 Q 90 20 180 40 T 360 40 T 540 40 T 720 40 T 900 40 T 1080 40 T 1260 40 T 1440 40 V 120 H 0 Z M1440 40 Q 1530 20 1620 40 T 1800 40 T 1980 40 T 2160 40 T 2340 40 T 2520 40 T 2700 40 T 2880 40 V 120 H 1440 Z" fill="#0369A1" opacity=".9" />
            </svg>
            <motion.div
              className="absolute bottom-6 left-0 w-64 sm:w-80"
              initial={{ x: "-35vw" }}
              animate={{ x: "38vw", transition: { duration: 2.6, ease: "easeOut" } }}
              exit={{ x: "120vw", transition: { duration: 0.6, ease: "easeIn" } }}
            >
              <motion.svg
                viewBox="150 100 520 340"
                className="w-full overflow-visible"
                animate={{ rotate: [-4, 4, -4], y: [0, 6, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              >
                <WoodenBoat />
                <StudentGirl x={270} />
                <StudentBoy x={520} />
                <Fisherman />
              </motion.svg>
            </motion.div>
          </div>
          <p className="mt-6 text-lg font-bold text-white drop-shadow">{t("loading.text")}</p>
          <div className="mt-3 flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="typing-dot h-2 w-2 rounded-full bg-amber-300" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
