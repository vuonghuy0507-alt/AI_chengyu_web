import "server-only";
import * as OpenCC from "opencc-js";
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
  // cột thêm ở migration 005 (bản tiếng Trung của mục 注意)
  "confusables_cn",
] as const;
export type ContentField = (typeof CONTENT_FIELDS)[number];

/**
 * Cột thiếu = null. Chuỗi rỗng '' là cố ý (vd. char_breakdown của từ láy) nên KHÔNG coi là thiếu.
 * confusables_cn chỉ được coi là thiếu khi DB đã có cột này (giá trị null, không phải undefined).
 */
export function missingFields(i: Partial<Idiom>): ContentField[] {
  return CONTENT_FIELDS.filter((f) => (f === "confusables_cn" ? i[f] === null : i[f] === null || i[f] === undefined));
}

const SPEC: Record<ContentField, string> = {
  meaning_cn: `"meaning_cn": "释义（简体中文，1-2句，只用简体字）"`,
  meaning_vn: `"meaning_vn": "nghĩa tiếng Việt: nghĩa đen; nghĩa bóng (1-2 câu, 100% tiếng Việt)"`,
  char_breakdown: `"char_breakdown": "chiết tự từng chữ theo ĐÚNG định dạng 'chữ: nghĩa | chữ: nghĩa' (dấu hai chấm, KHÔNG ngoặc đơn; chữ lặp lại chỉ giải thích 1 lần; nếu là từ láy thuần như 断断续续 thì để chuỗi rỗng ''). Ví dụ 画蛇添足 -> '画: vẽ | 蛇: con rắn | 添: thêm vào | 足: chân'"`,
  origin: `"origin": "出处：书名/作者（简体中文，简短）；不确定则为空字符串"`,
  story_cn: `"story_cn": "典故（简体中文，3-6句）。只有当该成语确有出自古籍/历史的具体故事（有人物、有情节，如百度百科「成语典故」所载）时才写；若只是“原指/本指/比喻……”之类的字面解释、或你不确定，必须返回空字符串''。绝对不要编造。只允许汉字、阿拉伯数字和中文标点，不得出现越南语、英语或其他符号"`,
  story_vn: `"story_vn": "bản dịch SÁT NGHĨA của story_cn sang tiếng Việt chuẩn; tên người, tên đất, tên sách viết bằng ÂM HÁN VIỆT (vd. 刘备 -> Lưu Bị, 《战国策》 -> Chiến quốc sách); TUYỆT ĐỐI không có chữ Hán nào trong câu. Nếu story_cn là chuỗi rỗng thì story_vn cũng PHẢI là chuỗi rỗng ''"`,
  example_hanzi: `"example_hanzi": ["đúng 3 câu ví dụ tiếng Trung giản thể tự nhiên, mỗi câu chứa nguyên văn thành ngữ"]`,
  example_vi: `"example_vi": ["đúng 3 bản dịch tiếng Việt tương ứng 3 câu ví dụ"]`,
  synonyms: `"synonyms": ["0-5 thành ngữ gần nghĩa có thật (giản thể)"]`,
  antonyms: `"antonyms": ["0-5 thành ngữ trái nghĩa có thật (giản thể)"]`,
  confusables: `"confusables": ["0-3 mục LƯU Ý THẬT SỰ CÓ GIÁ TRỊ cho HỌC SINH VIỆT NAM, mỗi mục bắt đầu bằng thành ngữ tiếng Trung rồi dấu hai chấm, phần giải thích 100% tiếng Việt. Chỉ được chọn các loại: (1) dễ viết sai chữ (chữ nào hay bị viết thành chữ nào); (2) người Việt thường dịch/hiểu sai theo thói quen (vd. 亡羊补牢 hay bị dịch 'mất bò mới lo làm chuồng' nên bị hiểu là chê hối hận muộn, thật ra mang nghĩa tích cực: sai rồi sửa vẫn kịp); (3) thành ngữ khác thật sự dễ nhầm và KHÁC NHAU rõ, giải thích khác ở đâu. CẤM các câu vô giá trị kiểu 'dễ nhầm với X vì X phổ biến hơn'. Không có gì đáng lưu ý thì trả mảng rỗng []. Ví dụ: '亡羊补牢: người Việt hay dịch là “mất bò mới lo làm chuồng” nên tưởng là lời chê; thực ra khuyên sai thì sửa ngay vẫn chưa muộn.'"]`,
  confusables_cn: `"confusables_cn": ["bản dịch TIẾNG TRUNG GIẢN THỂ của từng mục confusables, ĐÚNG số mục và ĐÚNG thứ tự; mỗi mục dạng '成语：中文说明'. Dịch tự nhiên như từ điển Trung Quốc viết cho người học, giữ đủ ý (chữ dễ viết sai, cách hiểu sai thường gặp, điểm khác nhau). Không có chữ Quốc ngữ. confusables rỗng thì trả []. Ví dụ: '亡羊补牢：越南学生常按越南俗语理解为“事后才后悔、为时已晚”的贬义，其实是褒义，指出了问题及时补救，还不算晚。'"]`,
};

type Raw = Record<string, unknown>;
const asList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : typeof v === "string" ? v.split(/[|,，、]/).map((x) => x.trim()).filter(Boolean) : [];

/* ---------- giản thể hóa + kiểm tra định dạng ---------- */
let t2s: ((s: string) => string) | null = null;
/** Ép mọi chữ Hán về giản thể */
export function toSimplified(text: string): string {
  if (!t2s) t2s = OpenCC.Converter({ from: "tw", to: "cn" });
  return t2s(text);
}
const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;
const LATIN = /[A-Za-zÀ-ỹ]/;
/** story_cn hợp lệ: chỉ chữ Hán + số + dấu câu tiếng Trung, có nội dung kể chuyện (không phải lời giải nghĩa) */
function validStoryCn(s: string): boolean {
  if (!s) return false;
  if (LATIN.test(s)) return false;
  if (!/^[\u3400-\u9fff0-9０-９，。、；：？！“”‘’《》（）〈〉「」『』…—·\s]+$/.test(s)) return false;
  if (s.length < 40) return false;
  if (/^(原指|本指|原意|原义|比喻|形容|指的是|意思是|这个成语|该成语)/.test(s.trim())) return false;
  return true;
}
/** story_vn hợp lệ: không còn chữ Hán */
function cleanStoryVn(s: string): string | null {
  const t = s.replace(/[（(][^（）()]*[\u3400-\u9fff][^（）()]*[)）]/g, "").replace(/\s{2,}/g, " ").trim();
  return HAN.test(t) ? null : t;
}
/** Mục Lưu ý: "成语: giải thích tiếng Việt"; bỏ mục vô giá trị / phần giải thích lẫn tiếng Trung lạ */
function cleanConfusable(item: string, hanzi: string): string | null {
  const m = item.match(/^\s*([\u3400-\u9fff]{2,12}(?:\s*(?:↔|vs|và|与|和|\/)\s*[\u3400-\u9fff]{2,12})?)\s*[:：]\s*(.+)$/);
  if (!m) return null;
  const head = toSimplified(m[1]);
  const body = m[2].trim();
  if (/phổ biến hơn|thường xuất hiện nhiều hơn|hay được dùng hơn/i.test(body) && body.length < 80) return null;
  if (!/[a-zà-ỹ]/i.test(body)) return null; // phải là tiếng Việt
  // chữ Hán trong phần giải thích chỉ được là chữ của các thành ngữ đang so sánh / trích dẫn trong ngoặc
  const allowed = new Set([...head, ...hanzi]);
  const quoted = new Set([...body.matchAll(/[「“"《]([\u3400-\u9fff]{1,12})[」”"》]/g)].flatMap((x) => [...x[1]]));
  for (const ch of body) if (HAN.test(ch) && !allowed.has(ch) && !quoted.has(ch)) return null;
  return `${head}: ${body.replace(/\|/g, "/")}`;
}

/** Mục 注意 tiếng Trung: "成语：中文说明" — không lẫn tiếng Việt */
function cleanConfusableCn(item: string): string | null {
  const t = toSimplified(item.trim());
  const m = t.match(/^\s*([\u3400-\u9fff]{2,12}(?:\s*(?:↔|与|和|\/)\s*[\u3400-\u9fff]{2,12})?)\s*[:：]\s*(.+)$/);
  if (!m) return null;
  const body = m[2].trim();
  if (/[à-ỹđ]/i.test(body)) return null; // còn chữ tiếng Việt
  if ((body.match(/[\u3400-\u9fff]/g) || []).length < 6) return null;
  return `${m[1]}：${body.replace(/\|/g, "/")}`;
}

/** Chuyển kết quả AI về đúng định dạng lưu DB (chuỗi), chỉ các cột được yêu cầu */
export function toDbValues(raw: Raw, fields: ContentField[], hanzi: string, existing: Partial<Idiom> = {}): Partial<Record<ContentField, string>> {
  const out: Partial<Record<ContentField, string>> = {};
  const zhFields: ContentField[] = ["meaning_cn", "origin", "story_cn", "example_hanzi", "synonyms", "antonyms"];
  for (const f of fields) {
    let v = raw[f];
    if (v === undefined || v === null) {
      if (f === "story_cn" || f === "story_vn" || f === "confusables") v = ""; // AI bỏ trống -> EMPTY
      else if (f === "confusables_cn") continue; // xử lý sau, phụ thuộc confusables
      else continue;
    }
    if (zhFields.includes(f)) v = Array.isArray(v) ? v.map((x) => toSimplified(String(x ?? ""))) : toSimplified(String(v));
    let s: string;
    if (f === "example_hanzi" || f === "example_vi") {
      const list = asList(v).slice(0, 3);
      if (f === "example_hanzi" && !list.some((x) => x.includes(hanzi))) continue;
      s = list.join("|");
    } else if (f === "synonyms" || f === "antonyms") {
      s = asList(v).filter((x) => x !== hanzi && /^[\u3400-\u9fff]{2,12}$/.test(x)).slice(0, 5).join(",");
    } else if (f === "confusables") {
      const items = Array.isArray(v) ? v.map((x) => String(x ?? "")) : String(v).split(/\|/);
      s = items.map((x) => cleanConfusable(x, hanzi)).filter(Boolean).slice(0, 3).join("|");
    } else if (f === "confusables_cn") {
      continue;
    } else if (f === "char_breakdown") {
      // ép định dạng "chữ: nghĩa | chữ: nghĩa" nếu AI lỡ dùng ngoặc đơn; chữ Hán về giản thể
      s = String(v)
        .split("|")
        .map((p) => p.trim().replace(/^(\S+)\s*[（(]\s*(.+?)\s*[)）]$/, "$1: $2"))
        .map((p) => p.replace(/^([^:：]+)([:：])/, (_m, c: string, sep: string) => toSimplified(c) + sep))
        .filter(Boolean)
        .join(" | ");
    } else if (f === "story_cn") {
      const t = String(v).trim();
      s = validStoryCn(t) ? t : ""; // không có / không đạt -> EMPTY
    } else if (f === "story_vn") {
      continue; // xử lý sau, phụ thuộc story_cn
    } else s = String(v).trim();
    out[f] = s;
  }
  if (fields.includes("confusables_cn")) {
    // bản tiếng Trung phải khớp số mục với bản tiếng Việt (đã làm sạch); thiếu/lệch thì để lần sau
    const vi = out.confusables ?? (existing.confusables as string | null | undefined);
    if (vi === "") out.confusables_cn = "";
    else if (vi) {
      const want = vi.split("|").filter(Boolean).length;
      const v = raw.confusables_cn;
      const items = (Array.isArray(v) ? v.map((x) => String(x ?? "")) : String(v ?? "").split(/\|/)).map(cleanConfusableCn).filter(Boolean) as string[];
      if (items.length >= want && want > 0) out.confusables_cn = items.slice(0, want).join("|");
    }
  }
  if (fields.includes("story_vn")) {
    const cn = out.story_cn ?? (existing.story_cn as string | null | undefined);
    if (cn === "" ) out.story_vn = ""; // không có câu chuyện tiếng Trung -> tiếng Việt cũng EMPTY
    else if (cn) {
      const vn = cleanStoryVn(String(raw.story_vn ?? "").trim());
      if (vn) out.story_vn = vn; // lẫn chữ Hán -> không lưu, để lần sau dịch lại
    }
  }
  return out;
}

/** Gọi AI sinh các cột còn thiếu */
export async function generateFields(i: Pick<Idiom, "hanzi" | "pinyin"> & Partial<Idiom>, fields: ContentField[]): Promise<Raw> {
  // story_vn phụ thuộc story_cn: nếu kho đã có story_cn thì chỉ dịch; nếu story_cn đang trống ('') thì khỏi hỏi
  const ask = fields.filter((f) => !(f === "story_vn" && i.story_cn === "") && !(f === "confusables_cn" && i.confusables === ""));
  if (!ask.length) return {};
  const storyCtx =
    ask.includes("story_vn") && !ask.includes("story_cn") && i.story_cn
      ? `\nstory_cn ĐÃ CÓ trong kho (hãy dịch sát đoạn này cho story_vn): ${i.story_cn}`
      : "";
  const confCtx =
    ask.includes("confusables_cn") && !ask.includes("confusables") && i.confusables
      ? `\nconfusables ĐÃ CÓ trong kho (${i.confusables.split("|").filter(Boolean).length} mục, ngăn bằng |) — hãy dịch sát từng mục sang tiếng Trung cho confusables_cn: ${i.confusables}`
      : "";
  return geminiJSON<Raw>({
    temperature: 0.2,
    system:
      "Bạn là chuyên gia Hán ngữ học soạn từ điển thành ngữ Trung–Việt cho học sinh Việt Nam. Chỉ dùng thông tin chính xác, đối chiếu tri thức từ các nguồn uy tín (Baidu Baike, 汉典, 成语词典). TUYỆT ĐỐI không bịa điển tích; không chắc thì trả chuỗi rỗng ''. Mọi chữ Hán phải là GIẢN THỂ.",
    prompt: `Thành ngữ: ${i.hanzi} (${i.pinyin || ""})
Thông tin đã có: 释义: ${i.meaning_cn || "—"}; Nghĩa Việt: ${i.meaning_vn || "—"}; Xuất xứ (出处): ${i.origin || "—"}${storyCtx}${confCtx}
Hãy trả về JSON object CHỈ gồm các khóa:
{${ask.map((f) => SPEC[f]).join(",\n")}}`,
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
