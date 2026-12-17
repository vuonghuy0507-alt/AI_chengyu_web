import type { CSSProperties } from "react";
import { PAL, SPRITES, type SpriteName } from "./sprites";
import { PX_PATHS, type PxName } from "./pxPaths";

/* Gom mỗi màu của sprite thành một path (các khối ngang 1px) -> SVG nhẹ, nét pixel sắc (crispEdges). */
const cache = new Map<string, { w: number; h: number; parts: [string, string][] }>();
function build(name: SpriteName) {
  const hit = cache.get(name);
  if (hit) return hit;
  const rows = SPRITES[name] as readonly string[];
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const byColor = new Map<string, string[]>();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      let run = 1;
      while (row[x + run] === ch) run++;
      const arr = byColor.get(ch) ?? [];
      arr.push(`M${x} ${y}h${run}v1h-${run}z`);
      byColor.set(ch, arr);
      x += run;
    }
  });
  const parts: [string, string][] = [...byColor.entries()].map(([ch, d]) => [PAL[ch] ?? "#000", d.join("")]);
  const res = { w, h, parts };
  cache.set(name, res);
  return res;
}

export function spriteSize(name: SpriteName) {
  const { w, h } = build(name);
  return { w, h };
}

/** Vẽ một sprite pixel. `scale` = số px màn hình cho mỗi pixel nghệ thuật (khi không đặt kích thước qua className). */
export function Sprite({
  name,
  className = "",
  style,
  scale,
  flip = false,
  title,
}: {
  name: SpriteName;
  className?: string;
  style?: CSSProperties;
  scale?: number;
  flip?: boolean;
  title?: string;
}) {
  const { w, h, parts } = build(name);
  const size = scale ? { width: w * scale, height: h * scale } : {};
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={className}
      style={{ ...size, ...(flip ? { transform: "scaleX(-1)" } : {}), ...style }}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {parts.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  );
}

/** Dùng bên trong một <svg> khác (vd. sân khấu câu cá): đặt sprite tại (x,y) với tỉ lệ `px`. */
export function SpriteG({ name, x = 0, y = 0, px = 1 }: { name: SpriteName; x?: number; y?: number; px?: number }) {
  const { parts } = build(name);
  return (
    <g transform={`translate(${x} ${y}) scale(${px})`} shapeRendering="crispEdges">
      {parts.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </g>
  );
}

/* Icon: icon thao tác dùng pixelarticons (đơn sắc, theo màu chữ); icon chủ đề biển dùng sprite màu viền đen. */
const THEMED = {
  shell: "iShell",
  coral: "iCoral",
  sail: "iSail",
  rod: "iRod",
  palette: "iPalette",
  magnet: "iMagnet",
  starfish: "iStar",
  fishIcon: "fishBlue",
} as const satisfies Record<string, SpriteName>;
export type IconName = PxName | keyof typeof THEMED;

export function Icon({ n, className = "", title }: { n: IconName; className?: string; title?: string }) {
  if (n in THEMED) {
    return <Sprite name={THEMED[n as keyof typeof THEMED]} className={`inline-block h-[1.15em] w-[1.15em] shrink-0 align-[-0.2em] ${className}`} title={title} />;
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      shapeRendering="crispEdges"
      className={`inline-block h-[1.1em] w-[1.1em] shrink-0 align-[-0.18em] ${className}`}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d={PX_PATHS[n as PxName]} />
    </svg>
  );
}
