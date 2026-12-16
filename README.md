# 成语之洋 · Website học thành ngữ tiếng Trung

Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Supabase (Auth + PostgreSQL) · Google Gemini (`@google/genai`)

## Tính năng
| # | Tính năng | Ở đâu |
|---|---|---|
| 1 | Trang chủ: biển động theo giờ → thả câu → cá cắn câu → thẻ cá → sóng lớn → khu học (tìm kiếm, thành ngữ hôm nay, thẻ ngẫu nhiên). Chuỗi ngày ra khơi (streak) | `/` – `app/page.tsx`, `components/ocean/*`, `api/daily`, `api/random`, `api/streak` |
| 2 | Tra cứu: gợi ý tức thì từ DB, pinyin có/không dấu (`pinyin_key`), gõ sai 1–2 chữ vẫn ra, AI chỉ chạy khi bấm Tìm mà không có kết quả; thành ngữ mới được AI xác minh rồi thêm vào kho | `/dictionary` – `components/dict/SearchBox.tsx` |
| 2b | Trang chi tiết 3 cột: menu neo, thẻ nội dung, phân tích chữ (Hanzi Writer, âm Hán Việt, thứ tự nét, luyện viết). AI chỉ điền cột đang trống (không ghi đè) và lưu vào kho (`api/enrich`, cần `SUPABASE_SERVICE_ROLE_KEY`) | `components/dict/IdiomDetail.tsx`, `CharPanel.tsx` |
| 3 | Chatbot AI 24/7 nổi ở mọi trang (stream, biết thành ngữ đang xem) | `components/ChatWidget.tsx`, `api/chat` |
| 4 | Tạo bài tập 4 dạng (điền chữ, kéo thả, đúng/sai, miêu tả), giải thích theo ngôn ngữ giao diện từ Flashcard hoặc tự chọn. Gemini soạn, có bộ sinh dự phòng khi AI lỗi | `/exercises`, `api/exercises` |
| 5 | Flashcard lật, cá nhân hóa 2 mặt, trình chiếu, copy/tải | `/flashcards` |
| – | Đăng nhập email + quên mật khẩu, điều khoản/chính sách (`/terms`, `/privacy`, hộp đồng ý), menu người dùng (đổi tên, ảnh đại diện, cài đặt, góp ý), giao diện đơn ngữ VI/中, màn hình chờ thuyền 3 người, âm thanh biển | `proxy.ts`, `lib/i18n.tsx`, `components/GlobalLoading.tsx`, `UserMenu.tsx`, `lib/sound.ts` |

## Chạy trên máy
```bash
npm install
cp .env.example .env.local   # điền GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```
Nếu **không** có biến Supabase, web chạy ở *chế độ demo* với 50 thành ngữ trong `data/idioms.csv` (không cần đăng nhập) để xem giao diện.

## Deploy lên Vercel
1. **Supabase → SQL Editor**: chạy lần lượt `supabase/migrations/002_web_features.sql` và `003_search_streak_avatar.sql` (cột `pinyin_key`, bảng `user_streaks`, bucket ảnh đại diện `avatars`). Cả hai an toàn khi chạy lại.
2. Đẩy code lên GitHub → Vercel → *Add New Project* → chọn repo (Framework: Next.js, giữ mặc định).
3. **Environment Variables** trên Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` (có thể thêm `GEMINI_API_KEY_1..10` để xoay vòng)
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (tùy chọn)
   - `SUPABASE_SERVICE_ROLE_KEY` (để AI lưu dữ liệu bổ sung vào kho; chỉ dùng phía server)
   - `NEXT_PUBLIC_AUTH_GOOGLE=1` (tùy chọn: chỉ bật khi đã tạo OAuth client Google và bật provider Google trong Supabase)
4. Deploy. Sau khi có tên miền (vd `https://chengyu.vercel.app`):
   **Supabase → Authentication → URL Configuration**: đặt *Site URL* = tên miền đó và thêm `https://<tên-miền>/auth/callback` vào *Redirect URLs* để link xác nhận email hoạt động.
   (Muốn đăng ký không cần xác nhận email: Authentication → Providers → Email → tắt *Confirm email*.)
5. Đổi biến môi trường xong phải **Redeploy** (biến `NEXT_PUBLIC_*` được gắn lúc build).

## Cấu trúc
```
app/            trang + API (api/chat, daily, enrich, exercises, handwriting, idiom/[id], save, saved, search, strokes/[char], suggest, feedback, me)
components/     giao diện (Navbar, UserMenu, ChatWidget, GlobalLoading, ConsentGate, ocean/* nền biển + ngư dân, dict/*)
lib/            data.ts (truy vấn Supabase), gemini.ts, hanviet.ts, i18n.tsx, types.ts
supabase/       file SQL
scripts/        seed / dịch dữ liệu (cột meaning_vi, story_vi). Web tự nhận cả tên meaning_vn / story_vn.
```

## Dữ liệu mở dùng kèm
- Âm Hán Việt: `hanviet-pinyin-words` (MIT) + `opencc-js` đổi giản → phồn.
- Nét chữ: `hanzi-writer` + `hanzi-writer-data` (phục vụ qua `/api/strokes`, không phụ thuộc CDN).
- Pinyin câu ví dụ: `pinyin-pro`.

## Tài nguyên nhóm có thể thay sau
- Logo: thay `public/logo.png` và favicon `app/icon.png` (PNG nền trong suốt, khuyến nghị 512×512).
- Âm thanh: đặt file vào `public/sounds/` (`waves.mp3`, `swim.mp3`, `cast.mp3`, `bite.mp3`, `reel.mp3`, `reveal.mp3`). Thiếu file nào thì web tự tạo âm bằng Web Audio.
- Chưa làm: đăng nhập Facebook, số điện thoại (OTP).

## Phong cách giao diện: Neo-Brutalism + Pixel Art
- **Token** ở `app/globals.css`: bảng màu (#1E90FF, #00D4FF, #0B3D91, #FF6B35, #FFD23F, #2ED573, #FF4D8D, nền kem #FFF8E7, chữ #0D1B2A), viền đen 2/3/4px, bo góc tối đa 4px, shadow cứng 4px/6px, không gradient/blur. Hoạt ảnh nhịp `steps()`, tôn trọng `prefers-reduced-motion`.
- **Sprite pixel** (cá, cá heo, rùa, sứa, san hô, ngư dân + thuyền, cá chép ôm bảng gỗ…) sinh bằng `python3 scripts/pixel_art.py` → `components/pixel/sprites.ts`. Muốn sửa hình thì sửa script rồi chạy lại.
- **Icon** ở `components/pixel/Pixel.tsx` (`<Icon n="search" />`): icon thao tác lấy từ pixelarticons (MIT), icon chủ đề biển là sprite màu.
- **Ảnh nhóm cung cấp**: `public/logo.png` (logo + favicon `app/icon.png`), `public/loading-boat.png` (màn chờ), `public/chatbot-avatar.jpg` (avatar Bác ngư dân). Ảnh tham chiếu gốc nằm trong `design/reference/`.
