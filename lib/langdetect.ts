/**
 * #28 — Chọn ngôn ngữ trả lời theo câu hỏi người dùng (chạy cục bộ, không gọi AI).
 * Ưu tiên: 1) yêu cầu tường minh  2) ngôn ngữ chiếm đa số ký tự  3) ngôn ngữ giao diện.
 */
export type ReplyLang = "vi" | "zh";

const ASK_ZH = /(bằng|dùng|sang|trả lời|giải thích|viết)\s*(bằng\s*)?tiếng\s*(trung|hoa|hán)|用\s*(中文|汉语|普通话)|中文回答|请用中文|in\s+chinese|answer\s+in\s+chinese/i;
const ASK_VI = /(bằng|dùng|sang|trả lời|giải thích|viết)\s*(bằng\s*)?tiếng\s*việt|tiếng\s*việt\s*(nhé|nha|đi|ạ)|用\s*越南语|越南语回答|请用越南语|in\s+vietnamese/i;
const CJK = /[㐀-鿿豈-﫿]/g;
const LATIN = /[a-zA-ZÀ-ỹđĐ]/g;

export function detectReplyLang(text: string, uiLang: ReplyLang = "vi"): { lang: ReplyLang; ambiguous: boolean; explicit: boolean } {
  const zhAsk = ASK_ZH.test(text);
  const viAsk = ASK_VI.test(text);
  if (zhAsk && !viAsk) return { lang: "zh", ambiguous: false, explicit: true };
  if (viAsk && !zhAsk) return { lang: "vi", ambiguous: false, explicit: true };
  const cjk = (text.match(CJK) || []).length;
  // mỗi từ tiếng Việt ~ 3-4 chữ cái; quy về "đơn vị từ" để so với số chữ Hán
  const viWords = (text.match(LATIN) || []).length / 3.5;
  if (cjk === 0 && viWords === 0) return { lang: uiLang, ambiguous: false, explicit: false };
  if (Math.abs(cjk - viWords) < 1) return { lang: "vi", ambiguous: true, explicit: false };
  return { lang: cjk > viWords ? "zh" : "vi", ambiguous: false, explicit: false };
}
