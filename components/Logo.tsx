"use client";

import { useState } from "react";

/**
 * LOGO — ảnh nhóm gửi (3 bạn câu cá trên thuyền), file public/logo.png.
 * Khung vuông viền đen kiểu Neo-Brutalism; thay file là toàn web đổi theo.
 */
export default function Logo({ size = 44, withText = false }: { size?: number; withText?: boolean }) {
  const [ok, setOk] = useState(true);
  return (
    <span className="inline-flex items-center gap-2">
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logo.png"
          alt="成语之洋"
          width={size}
          height={size}
          onError={() => setOk(false)}
          className="rounded-sm border-2 border-black bg-sand object-contain shadow-[2px_2px_0_#000]"
          style={{ width: size, height: size }}
        />
      ) : (
        <span className="font-han grid place-items-center rounded-sm border-2 border-black bg-primary font-black text-ink" style={{ width: size, height: size, fontSize: size * 0.5 }}>
          成
        </span>
      )}
      {withText && (
        <span className="hidden flex-col leading-none sm:flex">
          <span className="font-han text-xl font-black tracking-widest text-white [text-shadow:2px_2px_0_#000]">成语之洋</span>
          <span className="mt-1 text-[10px] font-black tracking-[0.25em] text-secondary">CHENGYU OCEAN</span>
        </span>
      )}
    </span>
  );
}
