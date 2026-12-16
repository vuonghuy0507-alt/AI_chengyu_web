import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client quyền quản trị (service role) — CHỈ dùng phía server cho Lazy Enrichment:
 * điền cột còn trống / thêm thành ngữ mới. Không bao giờ gửi khóa này xuống trình duyệt.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
