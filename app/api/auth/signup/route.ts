import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, EMAIL_RE, tooMany } from "@/lib/mailer";

/**
 * Đăng ký tạo tài khoản ngay phía server (đã xác nhận sẵn) — KHÔNG phụ thuộc email
 * xác nhận của Supabase (bộ gửi mặc định chỉ cho vài email/giờ -> lỗi 429 hàng loạt).
 * Sau đó trình duyệt đăng nhập bằng email + mật khẩu như bình thường.
 */
export async function POST(req: Request) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "NO_ADMIN" }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string };
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const name = String(body.name || "").trim().slice(0, 40) || email.split("@")[0];
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: "WEAK_PASSWORD" }, { status: 400 });
  if (tooMany(`su:${clientIp(req)}`, 8, 10 * 60_000)) return NextResponse.json({ error: "RATE" }, { status: 429 });

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return NextResponse.json({ error: "EXISTS" }, { status: 409 });
    if (/password/i.test(error.message)) return NextResponse.json({ error: "WEAK_PASSWORD" }, { status: 400 });
    console.error("[signup] lỗi tạo tài khoản:", error.message);
    return NextResponse.json({ error: "FAILED" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
