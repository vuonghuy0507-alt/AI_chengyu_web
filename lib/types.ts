// Kiểu dữ liệu khớp 100% với bảng `idioms` trên Supabase
export interface Idiom {
  id: string;
  hanzi: string;
  pinyin: string;
  hsk_level: string | number | null;
  meaning_cn: string | null;
  meaning_vn: string | null;
  char_breakdown: string | null;
  origin: string | null;
  story_cn: string | null;
  story_vn: string | null;
  example_hanzi: string | null;
  example_vi: string | null;
  synonyms: string | null;
  antonyms: string | null;
  confusables: string | null;
  /** (migration 005) âm Hán Việt cả thành ngữ — tự tính & lưu khi có người tra */
  hanviet?: string | null;
  /** (migration 005) bản tiếng Trung của mục 注意 — AI dịch từ confusables rồi lưu */
  confusables_cn?: string | null;
  created_at?: string | null;
}

export type IdiomLite = Pick<Idiom, "id" | "hanzi" | "pinyin" | "meaning_vn" | "meaning_cn" | "hsk_level">;

export const LITE_COLUMNS = "id, hanzi, pinyin, meaning_vn, meaning_cn, hsk_level";

export interface CharInfo {
  char: string;
  pinyin: string;
  hanviet: string;
}

/** Tách chuỗi theo dấu | (hoặc xuống dòng) và bỏ phần rỗng */
export function splitPipe(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\||\n/)
    .map((s) => s.trim())
    .filter((s) => s && s !== "无");
}

/** Tách danh sách thành ngữ đồng/trái nghĩa (dấu phẩy, chấm phẩy, dấu phẩy TQ, |) */
export function splitList(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/[,，、;；|\n]/)
    .map((s) => s.trim())
    .filter((s) => s && s !== "无");
}

export function hskLabel(level: string | number | null | undefined): string | null {
  if (level === null || level === undefined || level === "") return null;
  const s = String(level).trim();
  if (!s) return null;
  if (/^hsk/i.test(s)) return s.toUpperCase().replace(/\s+/g, "");
  const n = Number(s);
  if (!Number.isNaN(n) && n >= 7) return "HSK7-9";
  return `HSK${s}`;
}

/**
 * Đọc cột char_breakdown. Định dạng chuẩn: "画: vẽ | 蛇: con rắn".
 * Vẫn đọc được dạng cũ "画 (vẽ)". Chuỗi rỗng = từ láy thuần, không có chiết tự.
 */
export function parseBreakdown(text: string | null | undefined): { part: string; meaning: string }[] {
  if (!text) return [];
  return text
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const colon = p.match(/^([^:：]+?)\s*[:：]\s*(.*)$/);
      if (colon) return { part: colon[1].trim(), meaning: colon[2].trim() };
      const paren = p.match(/^(\S+?)\s*[（(]\s*(.+?)\s*[)）]$/);
      if (paren) return { part: paren[1], meaning: paren[2] };
      return { part: p, meaning: "" };
    });
}
