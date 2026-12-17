import { NextResponse } from "next/server";
import { getIdiomsByHanziFull } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { countHan, ESSAY_LIMIT, type EssaySpan, type EssayUpgrade } from "@/lib/polish";

export const maxDuration = 60;

interface AiSpan {
  phrase: string;
  idioms: { hanzi: string; replacement?: string; note?: string }[];
}
interface AiUpgrade {
  from: string;
  to: string;
  note?: string;
}
interface AiResult {
  /** thể loại AI tự xác định — chỉ dùng nội bộ, KHÔNG hiển thị cho người dùng */
  genre?: string;
  existing_idioms?: string[];
  spans?: AiSpan[];
  upgrades?: AiUpgrade[];
}

const HAN = /[\u3400-\u9fff]/;
const ONLY_ZH = /^[\u3400-\u9fff\uff0c\u3002\u3001\uff1b\uff1a\uff1f\uff01\u201c\u201d\u2018\u2019\u300a\u300b\uff08\uff09\u2026\u2014\u00b7\s0-9a-zA-Z%]+$/;

/**
 * 1.2 Thổi hồn văn chương / 润色文字
 * B1: AI tự xác định thể loại (thuyết minh, thư tín, kể chuyện, miêu tả, nghị luận…) — không hiện cho người dùng.
 * B2: theo thể loại, gợi ý THÀNH NGỮ (có trong kho) thay cho cụm/câu gốc — đúng ngữ pháp, tự nhiên, không dày đặc.
 * B3: nâng cấp từ vựng/câu chữ còn lại (từ gì -> thành gì) để bản văn mượt, có hồn.
 * Không đề xuất lại thành ngữ đã được dùng tốt trong bài gốc.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { text, lang } = (await req.json().catch(() => ({}))) as { text?: string; lang?: string };
  const essay = (text || "").replace(/\r/g, "").trim();
  const zh = lang === "zh";
  if (!essay) return errorJson("Hãy dán bài viết của bạn", 400);
  if (countHan(essay) > ESSAY_LIMIT) return errorJson(`Bài viết vượt quá ${ESSAY_LIMIT} chữ Hán`, 400);
  if (!hasGemini()) return errorJson("Chưa cấu hình GEMINI_API_KEY", 503);

  const n = countHan(essay);
  const maxIdioms = Math.max(1, Math.min(8, Math.round(n / 90)));
  const noteLang = zh ? "简体中文" : "tiếng Việt";

  let ai: AiResult = {};
  try {
    ai = await geminiJSON<AiResult>({
      temperature: 0.25,
      system:
        "Bạn là giáo viên dạy viết tiếng Trung giàu kinh nghiệm (từng chấm văn thi HSK/高考), giúp học sinh Việt Nam làm bài văn có hồn hơn mà vẫn giữ đúng ý, giọng văn và thể loại của người viết. Chỉ dùng thành ngữ có thật, chữ giản thể, đúng ngữ pháp. Thà đề xuất ít mà chuẩn còn hơn nhồi nhét.",
      prompt: `Bài văn của học sinh:
"""
${essay}
"""

LÀM THEO THỨ TỰ:
B1. Tự xác định THỂ LOẠI bài (说明文 thuyết minh / 书信 thư tín / 记叙文 kể chuyện / 描写文 miêu tả / 议论文 nghị luận / 应用文 / 抒情 / khác) và giọng văn (trang trọng, thân mật, hồn nhiên…). Ghi vào "genre" (chỉ để bạn dùng, người dùng không đọc).
B2. Liệt kê các thành ngữ ĐÃ có sẵn trong bài và được dùng đúng, hay vào "existing_idioms" — KHÔNG được đề xuất thay/thêm cho những chỗ đó, cũng không đề xuất lại chính các thành ngữ ấy.
B3. "spans": chọn TỐI ĐA ${maxIdioms} chỗ (cụm từ hoặc vế câu) mà thay bằng thành ngữ (成语) sẽ hay hơn RÕ RỆT và HỢP THỂ LOẠI:
   - thư tín/kể chuyện hồn nhiên: ít thành ngữ, chọn câu thông dụng, gần gũi; nghị luận/thuyết minh: thành ngữ chuẩn mực, chặt chẽ; miêu tả/trữ tình: thành ngữ giàu hình ảnh.
   - "phrase": trích NGUYÊN VĂN, chính xác từng ký tự (2–20 ký tự) có trong bài.
   - "idioms": 1–3 lựa chọn; mỗi lựa chọn có "hanzi" (thành ngữ) và "replacement" = đoạn viết lại để THAY THẲNG cho "phrase", đọc liền mạch với phần trước/sau, ĐÚNG NGỮ PHÁP (đúng vai trò: vị ngữ/định ngữ/trạng ngữ; thêm/bớt 得、地、的、了、得十分… nếu cần), không lặp ý, không gượng ép. "note": 1 câu ngắn bằng ${noteLang} nói vì sao hợp.
   - Không đặt 2 thành ngữ trong cùng một câu; không để hai câu liền nhau đều có thành ngữ mới; bài phải đọc tự nhiên, không "ngợp" thành ngữ.
B4. "upgrades": 3–10 chỗ NÂNG CẤP TỪ VỰNG / câu chữ KHÔNG dùng thành ngữ để bài mượt và có hồn hơn (từ dùng sai/lặp/nhạt → từ chính xác, giàu sắc thái; liên từ chuyển ý; sửa lỗi ngữ pháp nhỏ). Mỗi mục: "from" = trích NGUYÊN VĂN (1–25 ký tự) có trong bài, KHÔNG trùng hay chồng lên các "phrase" ở B3 và không đụng thành ngữ có sẵn; "to" = đoạn thay thế (chỉ tiếng Trung giản thể); "note": rất ngắn bằng ${noteLang}, dạng "vì sao".
Chỉ trả về JSON:
{"genre":"","existing_idioms":[],"spans":[{"phrase":"","idioms":[{"hanzi":"","replacement":"","note":""}]}],"upgrades":[{"from":"","to":"","note":""}]}`,
    });
  } catch (e) {
    console.error("Polish essay AI lỗi:", e);
    return errorJson("AI đang quá tải, bạn thử lại sau ít phút nhé", 503);
  }

  const aiSpans = Array.isArray(ai?.spans) ? ai.spans : [];
  const aiUps = Array.isArray(ai?.upgrades) ? ai.upgrades : [];
  const existing = (Array.isArray(ai?.existing_idioms) ? ai.existing_idioms : []).map((x) => String(x || "").trim()).filter((x) => x.length >= 3 && essay.includes(x));

  // các đoạn đã bị chiếm: thành ngữ dùng tốt sẵn trong bài (không đụng tới)
  const taken: [number, number][] = [];
  for (const e of existing) {
    let from = 0;
    let pos: number;
    while ((pos = essay.indexOf(e, from)) !== -1) {
      taken.push([pos, pos + e.length]);
      from = pos + e.length;
    }
  }
  const sentenceOf = (pos: number) => (essay.slice(0, pos).match(/[。！？!?\n]/g) || []).length;
  const overlaps = (a: number, b: number) => taken.some(([x, y]) => a < y && b > x);
  const locate = (phrase: string) => {
    let from = 0;
    let pos: number;
    while ((pos = essay.indexOf(phrase, from)) !== -1) {
      if (!overlaps(pos, pos + phrase.length)) return pos;
      from = pos + 1;
    }
    return -1;
  };

  // RÀNG BUỘC: chỉ giữ thành ngữ có trong kho, không lặp lại thành ngữ đã có trong bài
  const names = aiSpans.flatMap((s) => (Array.isArray(s?.idioms) ? s.idioms.map((i) => String(i?.hanzi || "").trim()) : []));
  const rows = await getIdiomsByHanziFull(names);
  const byHanzi = new Map(rows.map((r) => [r.hanzi, r]));

  const spans: EssaySpan[] = [];
  const usedIdioms = new Set<string>(existing);
  for (const s of aiSpans) {
    if (spans.length >= maxIdioms) break;
    const phrase = typeof s?.phrase === "string" ? s.phrase.trim() : "";
    if (!phrase || phrase.length > 30 || !Array.isArray(s.idioms)) continue;
    const suggestions = s.idioms
      .map((i) => {
        const row = byHanzi.get(String(i?.hanzi || "").trim());
        if (!row || usedIdioms.has(row.hanzi) || essay.includes(row.hanzi)) return null;
        const rep = typeof i.replacement === "string" && i.replacement.includes(row.hanzi) && i.replacement.length <= phrase.length + 16 ? i.replacement.trim() : row.hanzi;
        return {
          id: String(row.id),
          hanzi: row.hanzi,
          pinyin: row.pinyin,
          meaning_vn: (zh ? row.meaning_cn : row.meaning_vn) || row.meaning_cn || row.meaning_vn || "",
          replacement: rep,
          note: typeof i.note === "string" ? i.note.trim().slice(0, 120) : undefined,
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .filter((x, k, arr) => arr.findIndex((y) => y.hanzi === x.hanzi) === k)
      .slice(0, 3);
    if (!suggestions.length) continue;
    const pos = locate(phrase);
    if (pos === -1) continue;
    // không 2 thành ngữ mới trong cùng một câu (tránh "ngợp" thành ngữ)
    if (spans.some((x) => sentenceOf(x.start) === sentenceOf(pos))) continue;
    taken.push([pos, pos + phrase.length]);
    suggestions.forEach((x) => usedIdioms.add(x.hanzi));
    spans.push({ start: pos, end: pos + phrase.length, text: phrase, suggestions });
  }

  const upgrades: EssayUpgrade[] = [];
  for (const u of aiUps) {
    if (upgrades.length >= 10) break;
    const from = typeof u?.from === "string" ? u.from.trim() : "";
    const to = typeof u?.to === "string" ? u.to.trim() : "";
    if (!from || !to || from === to || from.length > 30 || !HAN.test(to) || !ONLY_ZH.test(to) || to.length > from.length * 2 + 12) continue;
    const pos = locate(from);
    if (pos === -1) continue;
    taken.push([pos, pos + from.length]);
    upgrades.push({ start: pos, end: pos + from.length, text: from, to, note: typeof u.note === "string" ? u.note.trim().slice(0, 120) : undefined });
  }

  spans.sort((a, b) => a.start - b.start);
  upgrades.sort((a, b) => a.start - b.start);
  console.log(`[essay] ${n} chữ · thể loại: ${String(ai?.genre || "?").slice(0, 20)} · ${spans.length} thành ngữ · ${upgrades.length} nâng cấp · giữ ${existing.length} thành ngữ có sẵn`);
  return NextResponse.json({ text: essay, spans, upgrades });
}
