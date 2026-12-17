import { NextResponse, after } from "next/server";
import { addHistory } from "@/lib/history";
import { getIdiom, getIdiomsByHanzi, getSavedIds } from "@/lib/data";
import { analyzeChars, buildExamples, ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";
import { splitList } from "@/lib/types";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = await ctx.params;
  const idiom = await getIdiom(decodeURIComponent(id));
  if (!idiom) return NextResponse.json({ error: "Không tìm thấy thành ngữ" }, { status: 404 });

  const [savedIds, related] = await Promise.all([
    getSavedIds(user.id),
    getIdiomsByHanzi([...splitList(idiom.synonyms), ...splitList(idiom.antonyms)]),
  ]);

  await ensureHanviet([idiom]);
  // ghi lịch sử tra cứu sau khi đã trả kết quả (không làm chậm trang)
  after(() => addHistory(user.id, { id: String(idiom.id), hanzi: idiom.hanzi, pinyin: idiom.pinyin || "" }).catch(() => {}));
  return NextResponse.json({
    idiom,
    chars: analyzeChars(idiom.hanzi, idiom.pinyin),
    hanviet: hanvietOf(idiom.hanzi, idiom.pinyin),
    examples: buildExamples(idiom.example_hanzi, idiom.example_vi, idiom.hanzi),
    saved: savedIds.includes(String(idiom.id)),
    // map chữ Hán -> id để tag đồng/trái nghĩa bấm được
    links: Object.fromEntries(related.map((r) => [r.hanzi, r.id])),
  });
}
