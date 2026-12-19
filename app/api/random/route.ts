import { NextResponse, type NextRequest } from "next/server";
import { randomIdioms } from "@/lib/data";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";

/** Ngày hiện tại theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD */
function vnDay() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

type Item = { id: string | number; hanzi: string; pinyin: string; meaning_vn?: string | null; meaning_cn?: string | null; hsk_level?: unknown; hanviet: string };
const cache = new Map<string, Item[]>();

/** Thẻ thành ngữ ngẫu nhiên cho trang chủ — cố định theo ngày (đổi 1 lần/ngày, giống nhau với mọi người) */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const n = Math.min(Number(req.nextUrl.searchParams.get("n")) || 6, 12);
  const day = vnDay();
  const key = `${day}:${n}`;
  let items = cache.get(key);
  if (!items) {
    const rows = await randomIdioms(n, `chengyu-${day}`);
    await ensureHanviet(rows);
    items = rows.map((i) => ({ id: i.id, hanzi: i.hanzi, pinyin: i.pinyin, meaning_vn: i.meaning_vn, meaning_cn: i.meaning_cn, hsk_level: i.hsk_level, hanviet: hanvietOf(i.hanzi, i.pinyin) }));
    if (items.length) {
      cache.clear();
      cache.set(key, items);
    }
  }
  return NextResponse.json({ items, day }, { headers: { "cache-control": "private, max-age=600" } });
}
