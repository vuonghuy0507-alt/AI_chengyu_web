import { NextResponse } from "next/server";
import { getIdiomsByHanzi, idiomCols } from "@/lib/data";
import { hasGemini } from "@/lib/gemini";
import { CONTENT_FIELDS, generateNewIdiom, toDbValues } from "@/lib/enrich";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { IS_DEMO } from "@/lib/env";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { HAN_RE } from "@/lib/pinyin";

export const maxDuration = 60;

/**
 * LAZY ENRICHMENT — thành ngữ CHƯA có trong kho:
 * AI xác minh là thành ngữ/tục ngữ thật -> sinh đủ cột -> thêm vào Supabase (khóa unique hanzi) -> trả id.
 * Không chắc chắn thì KHÔNG thêm.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { hanzi } = (await req.json().catch(() => ({}))) as { hanzi?: string };
  const h = [...(hanzi || "")].filter((c) => HAN_RE.test(c)).join("");
  if ([...h].length < 2 || [...h].length > 12) return errorJson("Chuỗi chữ Hán không hợp lệ", 400);

  const existing = await getIdiomsByHanzi([h]);
  if (existing[0]) return NextResponse.json({ id: existing[0].id, created: false });
  if (IS_DEMO) return errorJson("Chế độ demo không thêm được thành ngữ mới", 400);
  if (!hasGemini()) return errorJson("Chưa cấu hình GEMINI_API_KEY", 503);
  const admin = createAdminClient();
  if (!admin) return errorJson("Máy chủ chưa có SUPABASE_SERVICE_ROLE_KEY để thêm thành ngữ", 503);

  let raw;
  try {
    raw = await generateNewIdiom(h);
  } catch (e) {
    console.error("[create] AI lỗi:", h, e);
    return errorJson("AI đang bận, bạn thử lại sau nhé", 503);
  }
  const canonical = [...String(raw?.hanzi || h)].filter((c) => HAN_RE.test(c)).join("") || h;
  if (!raw?.is_idiom || Number(raw.confidence ?? 0) < 0.8 || !raw.pinyin) {
    console.log(`[create] Từ chối "${h}": AI không chắc là thành ngữ`, raw?.confidence);
    return errorJson(`“${h}” có vẻ không phải thành ngữ có thật — kho không thêm mục này.`, 422);
  }
  // AI sửa chính tả (vd. phồn -> giản): nếu dạng chuẩn đã có thì dùng luôn
  if (canonical !== h) {
    const ex2 = await getIdiomsByHanzi([canonical]);
    if (ex2[0]) return NextResponse.json({ id: ex2[0].id, created: false });
  }

  const values = toDbValues(raw, [...CONTENT_FIELDS], canonical);
  const cols = await idiomCols(await createClient());
  const row: Record<string, string> = { hanzi: canonical, pinyin: String(raw.pinyin).trim() };
  for (const [f, v] of Object.entries(values)) row[f === "meaning_vn" ? cols.meaning : f === "story_vn" ? cols.story : f] = v as string;

  const { error } = await admin.from("idioms").upsert(row, { onConflict: "hanzi", ignoreDuplicates: true });
  if (error) {
    console.error("[create] INSERT lỗi:", canonical, error.message);
    return errorJson("Không lưu được vào kho: " + error.message, 500);
  }
  const { data } = await admin.from("idioms").select("id").eq("hanzi", canonical).maybeSingle();
  console.log(`[create] Đã thêm thành ngữ mới: ${canonical}`);
  return NextResponse.json({ id: data?.id ? String(data.id) : null, created: true });
}
