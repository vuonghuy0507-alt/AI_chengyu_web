# TÀI LIỆU THIẾT KẾ DATABASE DỰ ÁN CHENGYU

## 1. Sơ đồ quan hệ (ERD)
- Bảng `saved_idioms` liên kết với bảng `idioms` qua cột `idiom_id`.
- Bảng `saved_idioms` liên kết với bảng `auth.users` (của Supabase) qua cột `user_id`.
- Bảng `chat_logs` liên kết với bảng `auth.users` qua cột `user_id`.

## 2. Chi tiết các bảng

### Bảng 1: `idioms` (Lưu trữ thành ngữ)
Bảng này chứa toàn bộ dữ liệu thành ngữ của dự án.
- `id` (UUID): Khóa chính.
- `hanzi` (TEXT): Chữ Hán (Bắt buộc, UNIQUE - dùng để chống trùng lặp khi upsert).
- `pinyin` (TEXT): Phiên âm.
- `hsk_level` (TEXT): Cấp độ HSK 3.0 (có thể null).
- `meaning_cn` (TEXT): Nghĩa tiếng Trung (lấy từ Baidu).
- `meaning_vi` (TEXT): Nghĩa tiếng Việt (dịch sát nghĩa).
- `char_breakdown` (TEXT): Chiết tự (ngăn cách bằng dấu `|`).
- `origin` (TEXT): Nguồn gốc, xuất xứ.
- `story_cn` (TEXT): Câu chuyện nguồn gốc (tiếng Trung).
- `story_vi` (TEXT): Câu chuyện nguồn gốc (tiếng Việt).
- `example_hanzi` (TEXT): 3 câu ví dụ tiếng Trung (ngăn cách bằng dấu `|`).
- `example_vi` (TEXT): Dịch 3 câu ví dụ (ngăn cách bằng dấu `|`).
- `synonyms` (TEXT): Từ gần nghĩa.
- `antonyms` (TEXT): Từ đối nghĩa.
- `confusables` (TEXT): Từ dễ nhầm lẫn.

### Bảng 2: `saved_idioms` (Lưu thành ngữ của user)
- `id` (UUID): Khóa chính.
- `user_id` (UUID): ID người dùng (liên kết bảng auth.users).
- `idiom_id` (UUID): ID thành ngữ (liên kết bảng idioms).
- `created_at` (TIMESTAMP): Thời gian lưu.

### Bảng 3: `chat_logs` (Lịch sử chat AI)
- `id` (UUID): Khóa chính.
- `user_id` (UUID): ID người dùng.
- `role` (TEXT): Vai trò (user hoặc assistant).
- `content` (TEXT): Nội dung tin nhắn.
- `created_at` (TIMESTAMP): Thời gian chat.

## 3. Quy trình đẩy dữ liệu (Seed Data)
Dự án có 2 script để đẩy dữ liệu lên Supabase:
- **Dữ liệu tinh (50 câu mẫu):** Chạy `npx tsx --env-file=.env.local scripts/seed.ts`
- **Dữ liệu thô (30,000+ câu):** Chạy `npx tsx --env-file=.env.local scripts/seed_big.ts`
*(Lưu ý: Cả 2 script đều dùng cơ chế Upsert dựa trên cột `hanzi`. Do đó, hãy nạp data thô trước, nạp data tinh sau để không bị ghi đè).*