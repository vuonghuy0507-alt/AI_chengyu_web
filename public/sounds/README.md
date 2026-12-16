# Âm thanh (tùy chọn)

Web đang tự TẠO âm thanh bằng Web Audio API (không cần file).
Muốn dùng âm thanh thật, chỉ cần thả file vào thư mục này với đúng tên dưới đây —
web sẽ tự ưu tiên file thật, file nào thiếu thì vẫn dùng âm tự tạo.

| Tên file        | Khi nào phát                        | Gợi ý              |
|-----------------|-------------------------------------|--------------------|
| waves.mp3       | Nền sóng biển (lặp lại)             | 20–60s, loop êm    |
| swim.mp3        | Bọt nước / cá bơi                   | < 1s               |
| cast.mp3        | Vung cần thả câu                    | < 1s               |
| bite.mp3        | Cá cắn câu                          | < 1s               |
| reel.mp3        | Quay guồng kéo cá                   | 1–2s               |
| reveal.mp3      | Khung thành ngữ hiện ra             | 1–2s               |

Định dạng: mp3 hoặc đổi đuôi trong `lib/sound.ts`. Âm lượng đã được chuẩn hóa trong code.
