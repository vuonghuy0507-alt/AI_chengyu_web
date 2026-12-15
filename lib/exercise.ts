// Kiểu dữ liệu bài tập — dùng chung cho server và client
export interface FillQ {
  id: string;
  idiomId: string;
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
  blanks: number[]; // vị trí các chữ bị khuyết
  options: string[]; // chữ ứng viên (đã gồm đáp án)
}
export interface DragQ {
  id: string;
  idiomId: string;
  hanzi: string;
  sentence: string; // có "____" ở chỗ cần điền
  vi: string;
}
export interface TfQ {
  id: string;
  idiomId: string;
  hanzi: string;
  sentence: string;
  correct: boolean;
  explanation: string;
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

/** Chuẩn hóa câu trả lời gõ tay: bỏ khoảng trắng, dấu câu */
export function normAnswer(s: string): string {
  return s.normalize("NFC").replace(/[\s\u3000.,，。!！?？、;；:："'“”‘’()（）《》<>\-—_~～]/g, "");
}
