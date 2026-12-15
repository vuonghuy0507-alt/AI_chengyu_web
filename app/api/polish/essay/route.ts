import { NextResponse } from "next/server";
import { getIdiomsByHanziFull } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { countHan, ESSAY_LIMIT, type EssaySpan } from "@/lib/polish";

export const maxDuration = 60;

interface AiSpan {
  phrase: string;
  idioms: { hanzi: string; replacement?: string }[];
}

/**
 * 1.2 Thổi hồn văn chương / 润色文字
 * Nhận bài văn (<= 1000 chữ Hán) -> các cụm có thể thay bằng thành ngữ TRONG KHO.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  const essay = (text || "").replace(/\r/g, "").trim();
  if (!essay) return errorJson("Hãy dán bài viết của bạn", 400);
  if (countHan(essay) > ESSAY_LIMIT) return errorJson(`Bài viết vượt quá ${ESSAY_LIMIT} chữ Hán`, 400);
  if (!hasGemini()) return errorJson("Chưa cấu hình GEMINI_API_KEY", 503);

  let ai: AiSpan[] = [];
  try {
    const r = await geminiJSON<{ spans: AiSpan[] }>({
      temperature: 0.3,
      system:
        "Bạn là giáo viên dạy viết tiếng Trung, giúp học sinh làm bài văn sinh động hơn bằng thành ngữ (成语) và cụm bốn chữ, giữ đúng ý và văn phong người viết. Chỉ đề xuất thành ngữ có thật, giản thể.",
      prompt: `Bài văn của học sinh:
"""
${essay}
"""

Hãy tìm tối đa 12 từ/cụm từ THÔNG THƯỜNG trong bài có thể thay bằng thành ngữ/cụm 4 chữ cho hay hơn, phù hợp văn phong.
Yêu cầu:
- "phrase": trích NGUYÊN VĂN, chính xác từng ký tự một đoạn ngắn (2-15 ký tự) có trong bài.
- "idioms": 1-3 thành ngữ thay thế, mỗi cái có "replacement" = đoạn viết lại để thay thẳng cho "phrase" sao cho câu vẫn đúng ngữ pháp (có chứa nguyên văn thành ngữ, có thể thêm/bớt trợ từ như 得、地、的、了).
Chỉ trả về JSON: {"spans":[{"phrase":"","idioms":[{"hanzi":"","replacement":""}]}]}`,
    });
    ai = Array.isArray(r?.spans) ? r.spans : [];
  } catch (e) {
    console.error("Polish essay AI lỗi:", e);
    return errorJson("AI đang quá tải, bạn thử lại sau ít phút nhé", 503);
  }

  // RÀNG BUỘC: chỉ giữ thành ngữ có trong kho
  const names = ai.flatMap((s) => (Array.isArray(s?.idioms) ? s.idioms.map((i) => String(i?.hanzi || "").trim()) : []));
  const rows = await getIdiomsByHanziFull(names);
  const byHanzi = new Map(rows.map((r) => [r.hanzi, r]));

  const spans: EssaySpan[] = [];
  const taken: [number, number][] = [];
  for (const s of ai) {
    const phrase = typeof s?.phrase === "string" ? s.phrase.trim() : "";
    if (!phrase || !Array.isArray(s.idioms)) continue;
    const suggestions = s.idioms
      .map((i) => {
        const row = byHanzi.get(String(i?.hanzi || "").trim());
        if (!row) return null;
        const rep = typeof i.replacement === "string" && i.replacement.includes(row.hanzi) ? i.replacement : row.hanzi;
        return { id: String(row.id), hanzi: row.hanzi, pinyin: row.pinyin, meaning_vn: row.meaning_vn || row.meaning_cn || "", replacement: rep };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .filter((x, k, arr) => arr.findIndex((y) => y.hanzi === x.hanzi) === k)
      .slice(0, 3);
    if (!suggestions.length) continue;
    // vị trí đầu tiên chưa bị cụm khác chiếm
    let from = 0;
    let pos = -1;
    while ((pos = essay.indexOf(phrase, from)) !== -1) {
      const end = pos + phrase.length;
      if (!taken.some(([a, b]) => pos < b && end > a)) break;
      from = pos + 1;
    }
    if (pos === -1) continue;
    taken.push([pos, pos + phrase.length]);
    spans.push({ start: pos, end: pos + phrase.length, text: phrase, suggestions });
  }
  spans.sort((a, b) => a.start - b.start);
  return NextResponse.json({ text: essay, spans });
}
