import { NextResponse } from "next/server";
import { getIdiom } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { isResponse, requireUser } from "@/lib/api";
import { splitPipe } from "@/lib/types";
import { sentencePinyin } from "@/lib/hanviet";

export interface Enriched {
  meaning_vn?: string;
  meaning_cn?: string;
  story_vn?: string;
  story_cn?: string;
  examples?: { hanzi: string; vi: string; py?: string }[];
  synonyms?: string[];
  antonyms?: string[];
  confusables?: string;
}

// AI bổ sung các trường còn trống (kho 30.000 thành ngữ thô chỉ có nghĩa tiếng Trung)
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const idiom = id ? await getIdiom(String(id)) : null;
  if (!idiom) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  if (!hasGemini()) return NextResponse.json({ data: {} });

  const need: string[] = [];
  if (!idiom.meaning_vn) need.push(`"meaning_vn": "nghĩa tiếng Việt (nghĩa đen; nghĩa bóng), 1-2 câu"`);
  if (!idiom.meaning_cn) need.push(`"meaning_cn": "释义（简体中文，1-2句）"`);
  const exVi = splitPipe(idiom.example_vi);
  if (!idiom.example_hanzi || exVi.length === 0)
    need.push(`"examples": [{"hanzi":"câu ví dụ tiếng Trung tự nhiên có chứa nguyên văn thành ngữ","vi":"bản dịch tiếng Việt"}] (đúng 3 câu, mức độ trang trọng -> thân mật)`);
  if (!idiom.story_vn) need.push(`"story_vn": "điển tích/nguồn gốc kể ngắn gọn sinh động bằng tiếng Việt (3-5 câu); nếu thành ngữ không có điển tích thì để chuỗi rỗng"`);
  if (!idiom.story_cn) need.push(`"story_cn": "典故（简体中文，3-5句，没有则留空）"`);
  if (!idiom.synonyms) need.push(`"synonyms": ["tối đa 3 thành ngữ gần nghĩa"]`);
  if (!idiom.antonyms) need.push(`"antonyms": ["tối đa 3 thành ngữ trái nghĩa, có thể rỗng"]`);
  if (!idiom.confusables) need.push(`"confusables": "1-2 câu hoàn chỉnh tiếng Việt chỉ ra thành ngữ dễ nhầm và cách phân biệt"`);
  if (!need.length) return NextResponse.json({ data: {} });

  try {
    const data = await geminiJSON<Enriched>({
      temperature: 0.4,
      system: "Bạn là chuyên gia Hán ngữ học, soạn tài liệu học thành ngữ cho người Việt. Chỉ dùng thông tin chính xác, không bịa điển tích.",
      prompt: `Thành ngữ: ${idiom.hanzi} (${idiom.pinyin})
Thông tin sẵn có: 释义: ${idiom.meaning_cn || "无"}; Nguồn gốc: ${idiom.origin || "无"}; Ví dụ: ${idiom.example_hanzi || "无"}
Hãy trả về JSON object CHỈ gồm các khóa sau:
{${need.join(",\n")}}`,
    });
    if (Array.isArray(data?.examples)) {
      data.examples = data.examples
        .filter((e) => e && typeof e.hanzi === "string")
        .map((e) => ({ ...e, py: sentencePinyin(e.hanzi) }));
    }
    return NextResponse.json({ data });
  } catch (e) {
    console.error("Enrich lỗi:", e);
    return NextResponse.json({ data: {}, error: "AI tạm thời bận" });
  }
}
