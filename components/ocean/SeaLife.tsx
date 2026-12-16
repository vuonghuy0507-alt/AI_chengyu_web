"use client";

/* Sinh vật biển vẽ SVG có đổ bóng, chuyển màu (không nét trẻ con) */

export function RealFish({ body = ["#FDBA74", "#EA580C"], className = "", stripes = false }: { body?: [string, string]; className?: string; stripes?: boolean }) {
  const id = `f${body[0].slice(1)}${body[1].slice(1)}`;
  return (
    <svg viewBox="0 0 120 60" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={body[0]} />
          <stop offset="1" stopColor={body[1]} />
        </linearGradient>
        <radialGradient id={`${id}s`} cx=".35" cy=".3" r=".7">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* đuôi */}
      <path d="M88 30 C98 18 108 10 118 6 C112 20 112 40 118 54 C108 50 98 42 88 30 Z" fill={`url(#${id}b)`} opacity=".9" />
      {/* vây lưng & bụng */}
      <path d="M40 12 C52 2 70 4 78 14 C64 12 52 13 40 18 Z" fill={body[1]} opacity=".85" />
      <path d="M48 46 C56 56 66 56 72 48 Z" fill={body[1]} opacity=".75" />
      {/* thân */}
      <path d="M6 30 C14 12 40 8 62 10 C78 12 90 22 92 30 C90 38 78 48 62 50 C40 52 14 48 6 30 Z" fill={`url(#${id}b)`} />
      <path d="M6 30 C14 12 40 8 62 10 C78 12 90 22 92 30 C90 38 78 48 62 50 C40 52 14 48 6 30 Z" fill={`url(#${id}s)`} />
      {stripes && [34, 50, 66].map((x) => <path key={x} d={`M${x} 12 C${x - 6} 24 ${x - 6} 38 ${x} 49`} stroke="#fff" strokeOpacity=".7" strokeWidth="4" fill="none" />)}
      {/* mang + vây ngực */}
      <path d="M26 18 C20 26 20 34 26 42" stroke="#000" strokeOpacity=".18" strokeWidth="2" fill="none" />
      <path d="M36 32 C42 36 46 42 44 46 C38 42 34 38 36 32 Z" fill="#fff" opacity=".45" />
      {/* mắt */}
      <circle cx="16" cy="26" r="4.2" fill="#fff" />
      <circle cx="15.2" cy="26" r="2.6" fill="#0f172a" />
      <circle cx="14.4" cy="25" r=".9" fill="#fff" />
    </svg>
  );
}

export const FISH_PALETTES: [string, string][] = [
  ["#FDBA74", "#EA580C"],
  ["#93C5FD", "#1D4ED8"],
  ["#FDE68A", "#D97706"],
  ["#A7F3D0", "#047857"],
  ["#FBCFE8", "#BE185D"],
  ["#E2E8F0", "#475569"],
];
