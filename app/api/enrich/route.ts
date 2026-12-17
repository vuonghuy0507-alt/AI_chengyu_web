import { NextResponse } from "next/server";
import { getIdiom, idiomCols } from "@/lib/data";
import { hasGemini } from "@/lib/gemini";
import { buildExamples } from "@/lib/hanviet";
import { generateFields, missingFields, toDbValues, type ContentField } from "@/lib/enrich";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { IS_DEMO } from "@/lib/env";
import { isResponse, requireUser } from "@/lib/api";

export const maxDuration = 60;

/**
 * LAZY ENRICHMENT
 * - Đủ 14 cột: không gọi AI.
 * - Thiếu cột: AI chỉ sinh các cột thiếu -> UPDATE đúng các cột đang NULL (không ghi đè dữ liệu có sẵn).
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const idiom = id ? await getIdiom(String(id)) : null;
  if (!idiom) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });

  const need = missingFields(idiom);
  if (!need.length) return NextResponse.json({ data: {}, saved: false, complete: true });
  if (!hasGemini()) return NextResponse.json({ data: {}, saved: false });

  let values: Partial<Record<ContentField, string>> = {};
  try {
    const raw = await generateFields(idiom, need);
    values = toDbValues(raw, need, idiom.hanzi, idiom);
  } catch (e) {
    console.error("[enrich] AI lỗi:", idiom.hanzi, e);
    return NextResponse.json({ data: {}, saved: false, error: "AI tạm thời bận" });
  }

  // Ghi DB: chỉ các cột còn NULL
  let saved = false;
  const admin = IS_DEMO ? null : createAdminClient();
  if (admin && Object.keys(values).length) {
    const cols = await idiomCols(await createClient());
    const patch: Record<string, string> = {};
    for (const [f, v] of Object.entries(values)) {
      const dbCol = f === "meaning_vn" ? cols.meaning : f === "story_vn" ? cols.story : f;
      patch[dbCol] = v as string;
    }
    let q = admin.from("idioms").update(patch, { count: "exact" }).eq("id", idiom.id);
    for (const c of Object.keys(patch)) q = q.is(c, null);
    const { error, count } = await q;
    if (error) console.error("[enrich] UPDATE lỗi:", idiom.hanzi, error.message);
    else {
      saved = (count ?? 0) > 0;
      console.log(`[enrich] ${idiom.hanzi}: điền ${Object.keys(patch).join(", ")} -> ${saved ? "đã lưu" : "bỏ qua (đã có người điền)"}`);
    }
  }

  // Trả về cho giao diện (ví dụ kèm pinyin)
  const examples =
    values.example_hanzi !== undefined ? buildExamples(values.example_hanzi, values.example_vi ?? idiom.example_vi, idiom.hanzi) : undefined;
  return NextResponse.json({
    data: {
      ...values,
      synonyms: values.synonyms ? values.synonyms.split(",") : undefined,
      antonyms: values.antonyms ? values.antonyms.split(",") : undefined,
      examples: examples?.map((e) => ({ hanzi: e.zh, py: e.py, vi: e.vi })),
    },
    saved,
  });
}
