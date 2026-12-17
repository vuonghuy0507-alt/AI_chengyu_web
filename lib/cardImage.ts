"use client";

import { PAL, SPRITES, type SpriteName } from "@/components/pixel/sprites";

/* Vẽ thẻ thành ngữ thành ảnh PNG theo phong cách Neo-Brutalism + Pixel:
   nền kem, khung viền đen dày + bóng cứng, dải sóng pixel trên/dưới, sinh vật biển pixel ở 4 góc,
   chữ Hán Noto Sans SC (không bóng, không viền), dải chân thẻ navy có tên web. */

export interface CardData {
  hanzi: string;
  pinyin: string;
  hanviet?: string;
  meaning: string;
  example?: string;
  hsk?: string | null;
  footer?: string;
}

const W = 1080;
const H = 1350;

function sprite(g: CanvasRenderingContext2D, name: SpriteName, x: number, y: number, px: number, flip = false) {
  const rows = SPRITES[name] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length));
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const ch = row[rx];
      if (ch === ".") continue;
      g.fillStyle = PAL[ch] ?? "#000";
      const cx = flip ? w - 1 - rx : rx;
      g.fillRect(x + cx * px, y + ry * px, px, px);
    }
  });
}

function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, border = 6, shadow = 12) {
  g.fillStyle = "#000";
  g.fillRect(x + shadow, y + shadow, w, h);
  g.fillRect(x, y, w, h);
  g.fillStyle = fill;
  g.fillRect(x + border, y + border, w - border * 2, h - border * 2);
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, cjk: boolean): string[] {
  const units = cjk ? Array.from(text) : text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const u of units) {
    const next = line ? (cjk ? line + u : `${line} ${u}`) : u;
    if (g.measureText(next).width > maxW && line) {
      lines.push(line);
      line = u;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Dải sóng pixel: các khối vuông nhô lên từ mép baseY, đỉnh viền đen + bọt trắng */
function waveBand(g: CanvasRenderingContext2D, baseY: number, fill: string) {
  const s = 12;
  const pattern = [0, 1, 2, 2, 1, 0, 0, 1];
  for (let x = 0, i = 0; x < W; x += s, i++) {
    const lv = pattern[i % pattern.length] + 1;
    const top = baseY - lv * s;
    g.fillStyle = fill;
    g.fillRect(x, top, s, baseY - top + s);
    g.fillStyle = "#000";
    g.fillRect(x, top, s, 4);
    if (lv === 3) {
      g.fillStyle = "#FFFFFF";
      g.fillRect(x, top + 4, s, 4);
    }
  }
}

export async function renderCardPng(d: CardData): Promise<string> {
  try {
    await document.fonts?.ready;
  } catch {}
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;

  // nền biển phẳng + viền sóng trang trí
  g.fillStyle = "#1E90FF";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#7EC8FF";
  g.fillRect(0, 0, W, 130);
  waveBand(g, 130, "#00D4FF");
  g.fillStyle = "#0B3D91";
  g.fillRect(0, H - 110, W, 110);
  waveBand(g, H - 110, "#00D4FF");
  g.fillStyle = "#0B3D91";
  g.fillRect(0, H - 98, W, 98);

  // sinh vật pixel ở 4 góc (ngoài vùng chữ)
  sprite(g, "fishYellow", 40, 26, 5);
  sprite(g, "clownfish", W - 140, 34, 5, true);
  sprite(g, "starfish", 34, H - 108, 6);
  sprite(g, "coralPink", W - 130, H - 118, 6);

  // tấm thẻ kem
  const X = 70;
  const Y = 170;
  const CW = W - 140 - 12;
  const CH = H - 340 - 12;
  box(g, X, Y, CW, CH, "#FFF8E7", 8, 14);
  // đinh pixel 4 góc
  g.fillStyle = "#0D1B2A";
  for (const [px, py] of [
    [X + 22, Y + 22],
    [X + CW - 34, Y + 22],
    [X + 22, Y + CH - 34],
    [X + CW - 34, Y + CH - 34],
  ])
    g.fillRect(px, py, 12, 12);

  const cx = X + CW / 2;
  let y = Y + 90;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";

  // nhãn HSK
  if (d.hsk) {
    g.font = "800 30px 'Be Vietnam Pro', sans-serif";
    const tw = g.measureText(d.hsk).width + 40;
    box(g, cx - tw / 2, y - 44, tw, 56, "#0B3D91", 4, 6);
    g.fillStyle = "#FFFFFF";
    g.fillText(d.hsk, cx, y - 6);
    y += 40;
  }

  // chữ Hán lớn
  const size = d.hanzi.length > 6 ? 110 : 150;
  g.font = `700 ${size}px 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif`;
  g.fillStyle = "#0D1B2A";
  y += size;
  g.fillText(d.hanzi, cx, y);

  // pinyin
  y += 70;
  g.font = "700 46px 'Be Vietnam Pro', sans-serif";
  g.fillStyle = "#0B3D91";
  g.fillText(d.pinyin, cx, y);

  // Hán Việt (nhãn vàng)
  if (d.hanviet) {
    y += 40;
    g.font = "700 34px 'Be Vietnam Pro', sans-serif";
    const label = `Hán Việt: ${d.hanviet}`;
    const tw = g.measureText(label).width + 48;
    box(g, cx - tw / 2, y, tw, 64, "#FFD23F", 4, 6);
    g.fillStyle = "#0D1B2A";
    g.fillText(label, cx, y + 44);
    y += 64;
  }

  // nghĩa
  const cjkMeaning = /[\u3400-\u9fff]/.test(d.meaning) && !/[a-zà-ỹ]/i.test(d.meaning);
  g.font = `500 40px ${cjkMeaning ? "'Noto Sans SC'" : "'Be Vietnam Pro'"}, sans-serif`;
  g.fillStyle = "#0D1B2A";
  y += 90;
  const mLines = wrap(g, d.meaning, CW - 160, cjkMeaning).slice(0, 5);
  for (const l of mLines) {
    g.fillText(l, cx, y);
    y += 58;
  }

  // ví dụ (khung trắng)
  if (d.example && y < Y + CH - 220) {
    y += 20;
    g.font = "500 32px 'Noto Sans SC', sans-serif";
    const eLines = wrap(g, d.example, CW - 220, true).slice(0, 3);
    const bh = eLines.length * 48 + 44;
    box(g, X + 70, y, CW - 140, bh, "#FFFFFF", 4, 8);
    g.fillStyle = "#0D1B2A";
    let ey = y + 58;
    for (const l of eLines) {
      g.fillText(l, cx, ey);
      ey += 48;
    }
  }

  // chân thẻ
  g.font = "700 34px 'Noto Sans SC', 'Be Vietnam Pro', sans-serif";
  g.fillStyle = "#FFFFFF";
  g.fillText(d.footer ?? "成语之洋 · CHENGYU OCEAN", W / 2, H - 46);

  // logo nhóm ở góc dưới trái thẻ (nếu tải được)
  await new Promise<void>((res) => {
    const img = new Image();
    img.onload = () => {
      g.fillStyle = "#000";
      g.fillRect(X + 34, Y + CH - 150, 116, 116);
      g.fillStyle = "#FFF8E7";
      g.fillRect(X + 38, Y + CH - 146, 108, 108);
      g.imageSmoothingEnabled = true;
      g.drawImage(img, X + 40, Y + CH - 144, 104, 104);
      res();
    };
    img.onerror = () => res();
    img.src = "/logo.png";
  });

  return c.toDataURL("image/png");
}

export async function downloadCardPng(d: CardData, filename: string) {
  const url = await renderCardPng(d);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
}
