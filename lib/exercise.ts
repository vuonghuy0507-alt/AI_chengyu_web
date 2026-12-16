// Kiểu dữ liệu bài tập — dùng chung cho server và client
export interface FillQ {
  id: string;
  idiomId: string;
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
  meaning_cn: string;
  blanks: number[]; // vị trí các chữ bị khuyết
  options: string[]; // chữ ứng viên (đã gồm đáp án)
}
export interface DragQ {
  id: string;
  idiomId: string;
  hanzi: string;
  sentence: string; // có "____" ở chỗ cần điền
  vi: string;
  meaning_vn: string;
  meaning_cn: string;
}
export interface TfQ {
  id: string;
  idiomId: string;
  hanzi: string;
  sentence: string;
  correct: boolean;
  /** #29: giải thích có sẵn cả 2 ngôn ngữ, giao diện chỉ hiển thị đúng 1 ngôn ngữ đang chọn */
  explanation_vi: string;
  explanation_zh: string;
}
/** Dạng 4: đọc miêu tả -> tự gõ thành ngữ */
export interface DescQ {
  id: string;
  idiomId: string;
  hanzi: string;
  /** đáp án chấp nhận (giản thể + phồn thể) */
  accepted: string[];
  pinyin: string;
  meaning_vn: string;
  meaning_cn: string;
  example: string;
  example_vi: string;
  desc_zh: string;
  desc_vi: string;
}
export interface ExerciseSet {
  fill: FillQ[];
  drag: DragQ[];
  tf: TfQ[];
  desc: DescQ[];
  source: "ai" | "local" | "mixed";
}
export const BLANK = "____";

/*
 * GHI CHÚ CHO DEV (#29): mọi dạng bài tập — hiện có và thêm sau này — phải hiển thị phần giải thích
 * qua components/ExerciseExplanation.tsx, truyền đủ bản tiếng Việt + tiếng Trung; component tự chọn
 * đúng 1 ngôn ngữ theo giao diện. Không hard-code giải thích bằng một ngôn ngữ cố định.
 */

/** Chuẩn hóa câu trả lời gõ tay: bỏ khoảng trắng, dấu câu */
export function normAnswer(s: string): string {
  return s.normalize("NFC").replace(/[\s\u3000.,，。!！?？、;；:："'“”‘’()（）《》<>\-—_~～]/g, "");
}
