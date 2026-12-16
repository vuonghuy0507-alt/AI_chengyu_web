"use client";

import { useState } from "react";

/**
 * LOGO — dùng file public/logo.png (đề xuất 512x512 px, nền trong suốt).
 * Hiện là ảnh TẠM do Claude tạo; nhóm chỉ cần thay file public/logo.png là toàn web đổi theo.
 */
export default function Logo({ size = 44, withText = false }: { size?: number; withText?: boolean }) {
  const [ok, setOk] = useState(true);
  return (
    <span className="inline-flex items-center gap-2">
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/logo.png" alt="成语之洋" width={size} height={size} onError={() => setOk(false)} className="rounded-full shadow-md" style={{ width: size, height: size }} />
      ) : (
        <span className="font-han grid place-items-center rounded-full bg-sea-700 font-black text-white ring-2 ring-amber-400" style={{ width: size, height: size, fontSize: size * 0.5 }}>
          成
        </span>
      )}
      {withText && <span className="font-han hidden text-xl font-black tracking-widest text-white drop-shadow sm:inline">成语之洋</span>}
    </span>
  );
}
