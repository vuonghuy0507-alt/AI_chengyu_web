# 成语之洋 · Website học thành ngữ tiếng Trung

Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Supabase (Auth + PostgreSQL) · Google Gemini (`@google/genai`)

## Tính năng
| # | Tính năng | Ở đâu |
|---|---|---|
| 1 | Câu cá thành ngữ mỗi ngày (1 lần/ngày/tài khoản, Gemini viết câu chúc) | `/` – `components/DailyCatch.tsx`, `api/daily` |
| 2 | Tra cứu: gợi ý tức thì, pinyin không dấu, ✨ AI đoán từ, micro, viết tay (Gemini nhận dạng) | `/dictionary` – `components/dict/SearchBox.tsx` |
| 2b | Trang chi tiết 3 cột: menu neo, thẻ nội dung, phân tích chữ (Hanzi Writer, âm Hán Việt, thứ tự nét, luyện viết). AI tự bổ sung khi thiếu dữ liệu | `components/dict/IdiomDetail.tsx`, `CharPanel.tsx` |
| 3 | Chatbot AI 24/7 nổi ở mọi trang (stream, biết thành ngữ đang xem) | `components/ChatWidget.tsx`, `api/chat` |
| 4 | Tạo bài tập 3 dạng (điền chữ, kéo thả, đúng/sai) từ Flashcard hoặc tự chọn. Gemini soạn, có bộ sinh dự phòng khi AI lỗi | `/exercises`, `api/exercises` |
| 5 | Flashcard lật, cá nhân hóa 2 mặt, trình chiếu, copy/tải | `/flashcards` |
| – | Bắt buộc đăng nhập, đổi ngôn ngữ VI/中, màn hình chờ “成”风破浪，“语”你前行 | `proxy.ts`, `lib/i18n.tsx`, `components/OceanLoader.tsx` |

## Chạy trên máy
```bash
npm install
cp .env.example .env.local   # điền GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```
Nếu **không** có biến Supabase, web chạy ở *chế độ demo* với 50 thành ngữ trong `data/idioms.csv` (không cần đăng nhập) để xem giao diện.

## Deploy lên Vercel
1. **Supabase → SQL Editor**: chạy file `supabase/migrations/002_web_features.sql` (tạo bảng `feedback`, chính sách đọc `idioms`, chỉ mục tìm kiếm; an toàn khi chạy lại).
2. Đẩy code lên GitHub → Vercel → *Add New Project* → chọn repo (Framework: Next.js, giữ mặc định).
3. **Environment Variables** trên Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` (có thể thêm `GEMINI_API_KEY_1..10` để xoay vòng)
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (tùy chọn)
4. Deploy. Sau khi có tên miền (vd `https://chengyu.vercel.app`):
   **Supabase → Authentication → URL Configuration**: đặt *Site URL* = tên miền đó và thêm `https://<tên-miền>/auth/callback` vào *Redirect URLs* để link xác nhận email hoạt động.
   (Muốn đăng ký không cần xác nhận email: Authentication → Providers → Email → tắt *Confirm email*.)
5. Đổi biến môi trường xong phải **Redeploy** (biến `NEXT_PUBLIC_*` được gắn lúc build).

## Cấu trúc
```
app/            trang + API (api/chat, daily, enrich, exercises, handwriting, idiom/[id], save, saved, search, strokes/[char], suggest, feedback, me)
components/     giao diện (Navbar, ChatWidget, DailyCatch, FishingScene, Decor SVG, dict/*)
lib/            data.ts (truy vấn Supabase), gemini.ts, hanviet.ts, i18n.tsx, types.ts
supabase/       file SQL
scripts/        seed / dịch dữ liệu (cột meaning_vi, story_vi). Web tự nhận cả tên meaning_vn / story_vn.
```

## Dữ liệu mở dùng kèm
- Âm Hán Việt: `hanviet-pinyin-words` (MIT) + `opencc-js` đổi giản → phồn.
- Nét chữ: `hanzi-writer` + `hanzi-writer-data` (phục vụ qua `/api/strokes`, không phụ thuộc CDN).
- Pinyin câu ví dụ: `pinyin-pro`.
