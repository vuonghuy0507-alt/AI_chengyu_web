import { createClient } from '@supabase/supabase-js';

// Lấy thông tin từ biến môi trường
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Kiểm tra xem biến môi trường đã được cấu hình chưa để tránh lỗi runtime
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Thiếu biến môi trường Supabase. Vui lòng kiểm tra file .env.local');
}

// Khởi tạo và xuất (export) instance supabase để dùng chung
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
