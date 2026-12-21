import { NextResponse, after } from "next/server";
import { addHistory } from "@/lib/history";
import { getIdiom, getIdiomsByHanzi, getSavedIds } from "@/lib/data";
import { analyzeChars, buildExamples, ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";
import { splitList } from "@/lib/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { IS_DEMO } from "@/lib/env";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = await ctx.params;
  const idiomId = decodeURIComponent(id);
  // chạy song song: thành ngữ + danh sách đã lưu (không phụ thuộc nhau)
  const [idiom, savedIds] = await Promise.all([getIdiom(idiomId), getSavedIds(user.id)]);
  if (!idiom) return NextResponse.json({ error: "Không tìm thấy thành ngữ" }, { status: 404 });

  // Âm Hán Việt: đã lưu trong DB (cột hanviet) thì dùng luôn, khỏi tra bổ sung / gọi AI
  const stored = typeof idiom.hanviet === "string" && idiom.hanviet.trim() ? idiom.hanviet.trim() : null;
  const [related] = await Promise.all([
    getIdiomsByHanzi([...splitList(idiom.synonyms), ...splitList(idiom.antonyms)]),
    stored ? Promise.resolve() : ensureHanviet([idiom]),
  ]);

  const chars = analyzeChars(idiom.hanzi, idiom.pinyin);
  let hanviet = stored || hanvietOf(idiom.hanzi, idiom.pinyin);
  if (stored) {
    const tokens = stored.split(/\s+/);
    if (tokens.length === chars.length) chars.forEach((c, k) => !c.hanviet && tokens[k] !== "_" && (c.hanviet = tokens[k]));
  } else if (!hanviet.includes("_") && !IS_DEMO && idiom.hanviet === null) {
    // TỰ ENRICH: tính được đủ âm -> lưu vào DB, lần sau đọc thẳng
    const value = hanviet;
    after(async () => {
      const admin = createAdminClient();
      if (admin) await admin.from("idioms").update({ hanviet: value }).eq("id", idiom.id).is("hanviet", null);
    });
  }
  if (!hanviet) hanviet = "";

  // ghi lịch sử tra cứu sau khi đã trả kết quả (không làm chậm trang)
  after(() => addHistory(user.id, { id: String(idiom.id), hanzi: idiom.hanzi, pinyin: idiom.pinyin || "" }).catch(() => {}));
  return NextResponse.json({
    idiom,
    chars,
    hanviet,
    examples: buildExamples(idiom.example_hanzi, idiom.example_vi, idiom.hanzi),
    saved: savedIds.includes(String(idiom.id)),
    // map chữ Hán -> id để tag đồng/trái nghĩa bấm được
    links: Object.fromEntries(related.map((r) => [r.hanzi, r.id])),
  });
}
