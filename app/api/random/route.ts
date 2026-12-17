import { NextResponse, type NextRequest } from "next/server";
import { randomIdioms } from "@/lib/data";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";

/** Thẻ thành ngữ ngẫu nhiên cho trang chủ — lấy từ kho Supabase, đổi mỗi lần truy cập */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const n = Math.min(Number(req.nextUrl.searchParams.get("n")) || 6, 12);
  const rows = await randomIdioms(n);
  await ensureHanviet(rows);
  const items = rows.map((i) => ({ id: i.id, hanzi: i.hanzi, pinyin: i.pinyin, meaning_vn: i.meaning_vn, meaning_cn: i.meaning_cn, hsk_level: i.hsk_level, hanviet: hanvietOf(i.hanzi, i.pinyin) }));
  return NextResponse.json({ items }, { headers: { "cache-control": "no-store" } });
}
