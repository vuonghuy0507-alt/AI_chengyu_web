import { NextResponse } from "next/server";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { HSK_LEVELS, SAMPLE_TOPICS, hskCounts, hskPage, pickTopicIdioms, sampleTopicDeck, type HskLevel } from "@/lib/flashdata";
import type { Idiom } from "@/lib/types";

export const maxDuration = 60;
const withHv = async (rows: Idiom[]) => {
  await ensureHanviet(rows);
  return rows.map((i) => ({ ...i, hanviet: hanvietOf(i.hanzi, i.pinyin) }));
};

/** Thẻ theo bậc HSK và theo chủ đề mẫu */
export async function GET(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const u = new URL(req.url);
  const kind = u.searchParams.get("kind");
  try {
    if (kind === "hsk") {
      const level = u.searchParams.get("level") as HskLevel | null;
      if (!level) return NextResponse.json({ levels: HSK_LEVELS, counts: await hskCounts() });
      if (!HSK_LEVELS.includes(level)) return errorJson("level", 400);
      const page = Math.max(0, Number(u.searchParams.get("page") || 0));
      const r = await hskPage(level, page);
      return NextResponse.json({ items: await withHv(r.items), total: r.total, page });
    }
    if (kind === "topics") return NextResponse.json({ topics: SAMPLE_TOPICS });
    if (kind === "topic") return NextResponse.json({ items: await withHv(await sampleTopicDeck(u.searchParams.get("slug") || "")) });
    return errorJson("kind", 400);
  } catch (e) {
    console.error("[flash]", (e as Error).message);
    return errorJson("Không tải được bộ thẻ");
  }
}

/** Tự tạo bộ thẻ theo chủ đề người dùng nhập (tiếng Việt / tiếng Trung) + số lượng */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { topic, count } = (await req.json().catch(() => ({}))) as { topic?: string; count?: number };
  const tp = String(topic || "").trim().slice(0, 80);
  if (tp.length < 2) return errorJson("topic", 400);
  try {
    const rows = await pickTopicIdioms(tp, Number(count) || 10);
    return NextResponse.json({ items: await withHv(rows) });
  } catch (e) {
    console.error("[flash topic]", (e as Error).message);
    return errorJson("AI chưa tạo được bộ thẻ");
  }
}
