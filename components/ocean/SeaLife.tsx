import { Sprite } from "../pixel/Pixel";
import type { SpriteName } from "../pixel/sprites";

/* Cá pixel viền đen. Giữ chữ ký cũ (body = [màu sáng, màu đậm]) và chọn sprite cùng tông màu. */
function pick(body: [string, string], stripes: boolean): SpriteName {
  if (stripes) return "clownfish";
  const c = body.join(" ").toUpperCase();
  if (/1D4ED8|93C5FD|3B82F6|60A5FA/.test(c)) return "fishBlue";
  if (/FDE68A|D97706|FCD34D|F59E0B/.test(c)) return "fishYellow";
  if (/F9A8D4|DB2777|EC4899|FBCFE8/.test(c)) return "fishPink";
  if (/86EFAC|16A34A|A7F3D0|047857/.test(c)) return "fishGreen";
  return "clownfish";
}

export function RealFish({ body = ["#FDBA74", "#EA580C"], className = "", stripes = false }: { body?: [string, string]; className?: string; stripes?: boolean }) {
  return <Sprite name={pick(body, stripes)} className={className} />;
}

export const FISH_PALETTES: [string, string][] = [
  ["#FDBA74", "#EA580C"],
  ["#93C5FD", "#1D4ED8"],
  ["#FDE68A", "#D97706"],
  ["#A7F3D0", "#047857"],
  ["#FBCFE8", "#BE185D"],
];
