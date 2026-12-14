/**
 * Khi chưa cấu hình Supabase (thiếu NEXT_PUBLIC_SUPABASE_URL), web chạy ở
 * "chế độ demo" với 50 thành ngữ mẫu trong data/idioms.csv để vẫn xem được giao diện.
 * Khi deploy thật trên Vercel chỉ cần khai báo biến môi trường là tự dùng DB thật.
 */
export const IS_DEMO = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
