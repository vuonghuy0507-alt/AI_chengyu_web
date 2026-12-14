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
export interface ExerciseSet {
  fill: FillQ[];
  drag: DragQ[];
  tf: TfQ[];
  source: "ai" | "local" | "mixed";
}
export const BLANK = "____";
