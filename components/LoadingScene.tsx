"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Sprite } from "./pixel/Pixel";

const stepEase = (n: number) => (t: number) => Math.floor(t * n) / n;

/** Thuyền 3 bạn câu cá (ảnh nhóm gửi) lắc lư theo nhịp pixel */
function Boat({ className }: { className: string }) {
  return (
    <motion.div className={className} animate={{ rotate: [-4, 4, -4], y: [0, 6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: stepEase(4) }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/loading-boat.png" alt="" className="w-full select-none" draggable={false} />
    </motion.div>
  );
}

function Status({ text, big }: { text: string; big?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <p className={`rounded-sm border-3 border-black bg-white px-4 py-2 text-center font-black text-ink shadow-[4px_4px_0_#000] ${big ? "text-lg sm:text-xl" : "mx-4 text-base"}`}>{text}</p>
      <div className="px-loader mt-4" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

/**
 * Cảnh chờ dùng chung toàn web: thuyền 3 bạn câu cá chạy liên tục từ trái sang phải trên mặt biển pixel.
 * - mặc định: phủ KÍN toàn màn hình (màn chờ chuyển trang)
 * - inline: nằm trong một khung (màn chờ của Nâng tầm câu chữ)
 */
export default function LoadingScene({ text, inline = false }: { text: string; inline?: boolean }) {
  // độ rộng màn hình để thuyền đi trọn từ ngoài mép trái tới ngoài mép phải
  const [vw, setVw] = useState(0);
  useEffect(() => {
    const upd = () => setVw(window.innerWidth);
    upd();
    window.addEventListener("resize", upd);
    return () => window.removeEventListener("resize", upd);
  }, []);
  if (!inline) {
    const boatW = vw >= 1024 ? 320 : vw >= 640 ? 288 : 224;
    return (
      <div className="absolute inset-0 overflow-hidden bg-[#7EC8FF]">
        {/* trời: dải màu phẳng + mây + mặt trời */}
        <div className="absolute inset-x-0 top-0 h-[30%] bg-[#6EC0FF]" />
        <div className="absolute left-[6%] top-[10%] w-40 opacity-95 sm:w-56">
          <Sprite name="cloud" className="h-auto w-full" />
        </div>
        <div className="absolute right-[8%] top-[18%] w-32 sm:w-44">
          <Sprite name="cloud" className="h-auto w-full" />
        </div>
        <div className="animate-sun absolute right-[6%] top-[5%] w-16 sm:w-20">
          <Sprite name="sun" className="h-auto w-full" />
        </div>
        {/* biển: từ mặt nước (58%) xuống đáy */}
        <div className="absolute inset-x-0 bottom-0 top-[58%] bg-primary" />
        <div className="absolute inset-x-0 bottom-0 top-[78%] bg-[#1A6EBC]" />
        <div className="sea-surface absolute inset-x-0 top-[calc(58%-10px)]" />
        <div className="absolute inset-x-0 bottom-0 h-6 border-t-3 border-black bg-[#E8C98F]" />
        {/* thuyền chạy xuyên suốt màn hình từ trái sang phải, lặp lại cho tới khi tải xong */}
        {vw > 0 && (
          <motion.div
            key={vw}
            className="absolute left-0 top-[58%] -translate-y-[82%]"
            style={{ width: boatW }}
            initial={{ x: -boatW }}
            animate={{ x: [-boatW, vw + 20] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: stepEase(48) }}
          >
            <Boat className="w-full" />
          </motion.div>
        )}
        {/* chữ trạng thái nằm dưới mặt nước, không chồng lên thuyền */}
        <div className="absolute inset-x-0 top-[68%] px-4">
          <Status text={text} big />
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#7EC8FF] pb-2">
      <div className="relative h-44 w-full sm:h-52">
        <div className="absolute inset-x-0 bottom-0 h-16 bg-primary" />
        <div className="sea-surface absolute inset-x-0 bottom-14" />
        <motion.div
          className="absolute bottom-6 w-44 sm:w-56"
          initial={{ left: "-30%" }}
          animate={{ left: ["-30%", "100%"] }}
          transition={{ duration: 5, repeat: Infinity, ease: stepEase(50) }}
        >
          <Boat className="w-full" />
        </motion.div>
      </div>
      <div className="mt-4">
        <Status text={text} />
      </div>
    </div>
  );
}
