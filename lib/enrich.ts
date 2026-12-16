import "server-only";
import { geminiJSON } from "./gemini";
import type { Idiom } from "./types";

/** 11 cột nội dung có thể để AI bổ sung (không gồm id, hanzi, pinyin, hsk_level) */
export const CONTENT_FIELDS = [
  "meaning_cn",
  "meaning_vn",
  "char_breakdown",
  "origin",
  "story_cn",
  "story_vn",
  "example_hanzi",
  "example_vi",
  "synonyms",
  "antonyms",
  "confusables",
] as const;
export type ContentField = (typeof CONTENT_FIELDS)[number];

/** Cột thiếu = null/undefined. Chuỗi rỗng '' là cố ý (vd. char_breakdown của từ láy) nên KHÔNG coi là thiếu. */
export function missingFields(i: Partial<Idiom>): ContentField[] {
  return CONTENT_FIELDS.filter((f) => i[f] === null || i[f] === undefined);
}

const SPEC: Record<ContentField, string> = {
  meaning_cn: `"meaning_cn": "释义（简体中文，1-2句）"`,
  meaning_vn: `"meaning_vn": "nghĩa tiếng Việt: nghĩa đen; nghĩa bóng (1-2 câu)"`,
  char_breakdown: `"char_breakdown": "chiết tự từng chữ theo ĐÚNG định dạng 'chữ: nghĩa | chữ: nghĩa' (dấu hai chấm, KHÔNG ngoặc đơn; chữ lặp lại chỉ giải thích 1 lần; nếu là từ láy thuần như 断断续续 thì để chuỗi rỗng ''). Ví dụ 画蛇添足 -> '画: vẽ | 蛇: con rắn | 添: thêm vào | 足: chân'"`,
  origin: `"origin": "xuất xứ (tên sách/tác giả, tiếng Trung, ngắn); không rõ thì để chuỗi rỗng"`,
  story_cn: `"story_cn": "典故（简体中文，3-5句；没有典故则为空字符串）"`,
  story_vn: `"story_vn": "câu chuyện/điển tích bằng tiếng Việt (3-5 câu; không có thì chuỗi rỗng)"`,
  example_hanzi: `"example_hanzi": ["đúng 3 câu ví dụ tiếng Trung tự nhiên, mỗi câu chứa nguyên văn thành ngữ"]`,
  example_vi: `"example_vi": ["đúng 3 bản dịch tiếng Việt tương ứng 3 câu ví dụ"]`,
  synonyms: `"synonyms": ["0-5 thành ngữ gần nghĩa có thật"]`,
  antonyms: `"antonyms": ["0-5 thành ngữ trái nghĩa có thật"]`,
  confusables: `"confusables": ["0-3 mục dạng 'thành ngữ - dễ nhầm với X (giải thích ngắn tiếng Việt)'"]`,
};

type Raw = Record<string, unknown>;
const asList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : typeof v === "string" ? v.split(/[|,，、]/).map((x) => x.trim()).filter(Boolean) : [];

/** Chuyển kết quả AI về đúng định dạng lưu DB (chuỗi), chỉ các cột được yêu cầu */
export function toDbValues(raw: Raw, fields: ContentField[], hanzi: string): Partial<Record<ContentField, string>> {
  const out: Partial<Record<ContentField, string>> = {};
  for (const f of fields) {
    const v = raw[f];
    if (v === undefined || v === null) continue;
    let s: string;
    if (f === "example_hanzi" || f === "example_vi") {
      const list = asList(v).slice(0, 3);
      if (f === "example_hanzi" && !list.some((x) => x.includes(hanzi))) continue;
      s = list.join("|");
    } else if (f === "synonyms" || f === "antonyms") {
      s = asList(v).filter((x) => x !== hanzi).slice(0, 5).join(",");
    } else if (f === "confusables") {
      s = Array.isArray(v) ? asList(v).slice(0, 3).join(",") : String(v).trim();
    } else if (f === "char_breakdown") {
      // ép định dạng "chữ: nghĩa | chữ: nghĩa" nếu AI lỡ dùng ngoặc đơn
      s = String(v)
        .split("|")
        .map((p) => p.trim().replace(/^(\S+)\s*[（(]\s*(.+?)\s*[)）]$/, "$1: $2"))
        .filter(Boolean)
        .join(" | ");
    } else s = String(v).trim();
    out[f] = s;
  }
  return out;
}

/** Gọi AI sinh các cột còn thiếu */
export async function generateFields(i: Pick<Idiom, "hanzi" | "pinyin"> & Partial<Idiom>, fields: ContentField[]): Promise<Raw> {
  return geminiJSON<Raw>({
    temperature: 0.3,
    system:
      "Bạn là chuyên gia Hán ngữ học soạn từ điển thành ngữ Trung–Việt. Chỉ dùng thông tin chính xác; không bịa điển tích (không chắc thì để chuỗi rỗng). Tiếng Trung dùng giản thể.",
    prompt: `Thành ngữ: ${i.hanzi} (${i.pinyin || ""})
Thông tin đã có: 释义: ${i.meaning_cn || "—"}; Nghĩa Việt: ${i.meaning_vn || "—"}; Xuất xứ: ${i.origin || "—"}
Hãy trả về JSON object CHỈ gồm các khóa:
{${fields.map((f) => SPEC[f]).join(",\n")}}`,
  });
}

/** Kiểm tra 1 chuỗi có phải thành ngữ/tục ngữ tiếng Trung thật không, và sinh đủ dữ liệu */
export async function generateNewIdiom(hanzi: string): Promise<(Raw & { is_idiom?: boolean; confidence?: number; hanzi?: string; pinyin?: string }) | null> {
  return geminiJSON({
    temperature: 0.2,
    system:
      "Bạn là chuyên gia Hán ngữ học. Nhiệm vụ đầu tiên là XÁC MINH: chỉ trả is_idiom=true khi chắc chắn đây là thành ngữ (成语) hoặc tục ngữ/quán dụng ngữ tiếng Trung có thật, được ghi trong từ điển. Không chắc thì is_idiom=false.",
    prompt: `Chuỗi người dùng tra: "${hanzi}"
Trả về JSON:
{"is_idiom": true/false, "confidence": 0-1, "hanzi": "dạng giản thể chuẩn", "pinyin": "pinyin có dấu, cách nhau bằng dấu cách",
${CONTENT_FIELDS.map((f) => SPEC[f]).join(",\n")}}
Nếu is_idiom=false thì các trường khác để rỗng.`,
  });
}
