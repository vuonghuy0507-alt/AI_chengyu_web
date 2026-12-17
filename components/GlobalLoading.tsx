"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import LoadingScene from "./LoadingScene";

/** Loading toàn web: thuyền 3 bạn câu cá lắc lư trên sóng pixel từ trái sang phải; tải xong thì thuyền lướt đi */
export default function GlobalLoading({ active }: { active: boolean }) {
  const { t } = useLang();
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="global-loading"
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[150] flex flex-col items-center justify-center bg-[#7EC8FF]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.15 } }}
          exit={{ opacity: 0, transition: { duration: 0.18, delay: 0.3 } }}
        >
          <LoadingScene text={t("loading.text")} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
