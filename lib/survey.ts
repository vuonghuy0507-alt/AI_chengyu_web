/**
 * Câu hỏi khảo sát "Ý kiến người dùng" — BẢN MẪU, nhóm sửa trực tiếp ở đây.
 * Thêm/bớt câu hỏi hay lựa chọn: file Excel gửi về email tự đổi cột theo danh sách này.
 */
export interface SurveyQuestion {
  id: string;
  vi: string;
  zh: string;
  options: { vi: string; zh: string }[];
}

export const SURVEY: SurveyQuestion[] = [
  {
    id: "feature",
    vi: "Bạn dùng tính năng nào nhiều nhất?",
    zh: "你最常用哪个功能？",
    options: [
      { vi: "Tra cứu thành ngữ", zh: "查询成语" },
      { vi: "Nâng tầm câu chữ", zh: "笔尖生辉" },
      { vi: "Tạo bài tập", zh: "生成练习" },
      { vi: "Thẻ ôn tập", zh: "复习卡片" },
      { vi: "Hỏi Bác ngư dân", zh: "请教渔夫" },
    ],
  },
  {
    id: "ease",
    vi: "Giao diện web có dễ dùng không?",
    zh: "网站界面好用吗？",
    options: [
      { vi: "Rất dễ", zh: "非常好用" },
      { vi: "Dễ", zh: "好用" },
      { vi: "Bình thường", zh: "一般" },
      { vi: "Hơi khó", zh: "有点难用" },
      { vi: "Khó", zh: "难用" },
    ],
  },
  {
    id: "content",
    vi: "Nội dung thành ngữ (nghĩa, ví dụ, câu chuyện) có hữu ích không?",
    zh: "成语内容（释义、例句、典故）有帮助吗？",
    options: [
      { vi: "Rất hữu ích", zh: "非常有帮助" },
      { vi: "Hữu ích", zh: "有帮助" },
      { vi: "Bình thường", zh: "一般" },
      { vi: "Chưa hữu ích", zh: "帮助不大" },
    ],
  },
  {
    id: "speed",
    vi: "Tốc độ tải trang và AI trả lời?",
    zh: "页面加载和AI回答的速度如何？",
    options: [
      { vi: "Nhanh", zh: "快" },
      { vi: "Chấp nhận được", zh: "可以接受" },
      { vi: "Chậm", zh: "慢" },
    ],
  },
  {
    id: "recommend",
    vi: "Bạn có muốn giới thiệu web cho bạn bè không?",
    zh: "你愿意把网站推荐给朋友吗？",
    options: [
      { vi: "Chắc chắn có", zh: "一定会" },
      { vi: "Có thể", zh: "可能会" },
      { vi: "Không", zh: "不会" },
    ],
  },
];

/** Lưu đáp án theo chỉ số lựa chọn -> Excel ghi nhãn tiếng Việt cho nhóm đọc */
export type SurveyAnswers = Record<string, number>;
