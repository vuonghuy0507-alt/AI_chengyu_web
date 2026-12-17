// Kiểu dữ liệu tính năng "Nâng tầm câu chữ / 笔尖生辉" — dùng chung server & client

export interface ExprItem {
  id: string;
  hanzi: string;
  pinyin: string;
  hanviet: string;
  meaning_vn: string;
  cn_explain: string;
  context_good: string;
  context_bad: string;
  hsk_level: string | number | null;
}

export interface EssaySuggestion {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
  /** Cụm viết lại (đã lồng thành ngữ) để thay cho đoạn gốc */
  replacement: string;
  /** vì sao hợp với câu/bài này (ngắn, theo ngôn ngữ giao diện) */
  note?: string;
}

export interface EssaySpan {
  start: number;
  end: number;
  text: string;
  suggestions: EssaySuggestion[];
}

/** Chỗ nâng cấp từ vựng / câu chữ (không phải thành ngữ): từ gì -> thành gì */
export interface EssayUpgrade {
  start: number;
  end: number;
  text: string;
  to: string;
  /** lý do ngắn (theo ngôn ngữ giao diện) */
  note?: string;
}

export interface EssayResult {
  text: string;
  spans: EssaySpan[];
  upgrades: EssayUpgrade[];
}

export const ESSAY_LIMIT = 1000;

/** Đếm số chữ Hán */
export function countHan(s: string): number {
  return (s.match(/[㐀-鿿豈-﫿]/g) || []).length;
}
