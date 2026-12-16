"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "@/lib/i18n";

const stepEase = (n: number) => (t: number) => Math.floor(t * n) / n;

/** Loading toàn web: ảnh thuyền 3 bạn câu cá (ảnh nhóm gửi) lắc lư trên sóng pixel từ trái sang phải; tải xong thì thuyền lướt đi */
export default function GlobalLoading({ active }: { active: boolean }) {
  const { t } = useLang();
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="global-loading"
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[150] flex flex-col items-center justify-center overflow-hidden bg-[#7EC8FF]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.15 } }}
          exit={{ opacity: 0, transition: { duration: 0.18, delay: 0.3 } }}
        >
          <div className="relative h-60 w-full">
            {/* biển phẳng + sóng pixel */}
            <div className="absolute inset-x-0 bottom-0 h-16 border-t-0 bg-primary" />
            <div className="sea-surface absolute inset-x-0 bottom-14" />
            <motion.div
              className="absolute bottom-6 left-0 w-56 sm:w-72"
              initial={{ x: "-35vw" }}
              animate={{ x: "38vw", transition: { duration: 2.6, ease: stepEase(26) } }}
              exit={{ x: "120vw", transition: { duration: 0.6, ease: stepEase(6) } }}
            >
              <motion.div animate={{ rotate: [-4, 4, -4], y: [0, 6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: stepEase(4) }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/loading-boat.png" alt="" className="w-full select-none" draggable={false} />
              </motion.div>
            </motion.div>
          </div>
          <p className="mt-6 rounded-sm border-3 border-black bg-white px-4 py-2 text-lg font-black text-ink shadow-[4px_4px_0_#000]">{t("loading.text")}</p>
          <div className="px-loader mt-4" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
