import { NextResponse } from "next/server";
import { getIdiomsByHanziFull, searchIdioms } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { splitPipe, type Idiom } from "@/lib/types";
import type { ExprItem } from "@/lib/polish";

export const maxDuration = 60;

interface AiPick {
  hanzi: string;
  cn_explain?: string;
  context_good?: string;
  context_bad?: string;
}

function toItem(i: Idiom, ai?: AiPick, zh = false): ExprItem {
  const ex = zh ? splitPipe(i.example_hanzi)[0]?.replace(/[～~]/g, i.hanzi) : splitPipe(i.example_vi)[0];
  return {
    id: String(i.id),
    hanzi: i.hanzi,
    pinyin: i.pinyin,
    hanviet: hanvietOf(i.hanzi, i.pinyin),
    meaning_vn: i.meaning_vn || "",
    cn_explain: ai?.cn_explain || i.meaning_cn || "",
    context_good: ai?.context_good || (ex ? `${zh ? "例：" : "Ví dụ: "}${ex}` : ""),
    context_bad: ai?.context_bad || (zh ? "" : splitPipe(i.confusables)[0] || ""),
    hsk_level: i.hsk_level,
  };
}

/**
 * 1.1 Làm giàu diễn đạt / 升华表达
 * Người dùng nhập 1 cách diễn đạt (Việt/Trung) -> tối đa 4 thành ngữ CÓ TRONG KHO của web.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { q, lang } = (await req.json().catch(() => ({}))) as { q?: string; lang?: string };
  const zh = lang === "zh";
  const query = (q || "").trim().slice(0, 200);
  if (!query) return errorJson("Hãy nhập điều bạn muốn diễn đạt", 400);

  // Ứng viên tìm thẳng trong kho bằng từ khóa (nghĩa Việt / nghĩa Trung / pinyin)
  const dbHits = await searchIdioms(query, 12);

  if (!hasGemini()) {
    const full = await getIdiomsByHanziFull(dbHits.map((d) => d.hanzi));
    await ensureHanviet(full);
    return NextResponse.json({ items: full.slice(0, 4).map((i) => toItem(i, undefined, zh)), ai: false });
  }

  let picks: AiPick[] = [];
  try {
    const r = await geminiJSON<{ idioms: AiPick[] }>({
      temperature: 0.4,
      system:
        "Bạn là chuyên gia Hán ngữ giúp học sinh Việt Nam diễn đạt hay hơn bằng thành ngữ (成语) và cụm bốn chữ. Chỉ đề xuất thành ngữ có thật, phổ biến, viết bằng chữ giản thể.",
      prompt: `Người dùng muốn diễn đạt ý sau (có thể bằng tiếng Việt hoặc tiếng Trung): "${query}"
${dbHits.length ? `Một số thành ngữ trong kho có thể liên quan: ${dbHits.map((d) => d.hanzi).join("、")}` : ""}

Hãy phân tích ý định diễn đạt và đề xuất 10 thành ngữ/cụm 4 chữ Hán phù hợp nhất, sắp xếp từ phù hợp nhất. Ưu tiên các thành ngữ trong danh sách kho nếu thật sự phù hợp.
Với mỗi thành ngữ, viết:
- "cn_explain": giải thích ngắn bằng tiếng Trung (1 câu)
- "context_good": 1 câu ${zh ? "CHỈ bằng tiếng Trung giản thể" : "CHỈ bằng tiếng Việt"} nêu ngữ cảnh NÊN dùng (gắn với ý người dùng muốn diễn đạt)
- "context_bad": 1 câu ${zh ? "CHỈ bằng tiếng Trung giản thể" : "CHỈ bằng tiếng Việt"} nêu ngữ cảnh KHÔNG nên dùng / dễ dùng sai (sắc thái, đối tượng)
Chỉ trả về JSON: {"idioms":[{"hanzi":"","cn_explain":"","context_good":"","context_bad":""}]}`,
    });
    picks = Array.isArray(r?.idioms) ? r.idioms.filter((p) => p && typeof p.hanzi === "string") : [];
  } catch (e) {
    console.error("Polish expression AI lỗi:", e);
  }

  // RÀNG BUỘC: chỉ giữ thành ngữ có trong kho dữ liệu của web
  const names = [...picks.map((p) => p.hanzi.trim()), ...dbHits.map((d) => d.hanzi)];
  const rows = await getIdiomsByHanziFull(names);
  await ensureHanviet(rows);
  const byHanzi = new Map(rows.map((r) => [r.hanzi, r]));
  const out: ExprItem[] = [];
  for (const p of picks) {
    const row = byHanzi.get(p.hanzi.trim());
    if (row && !out.some((o) => o.hanzi === row.hanzi)) out.push(toItem(row, p, zh));
    if (out.length >= 4) break;
  }
  // AI lỗi / không trả gì: dùng kết quả từ khóa trong kho
  if (!picks.length) {
    for (const d of dbHits) {
      const row = byHanzi.get(d.hanzi);
      if (row && !out.some((o) => o.hanzi === row.hanzi)) out.push(toItem(row, undefined, zh));
      if (out.length >= 4) break;
    }
  }
  return NextResponse.json({ items: out, ai: picks.length > 0 });
}
