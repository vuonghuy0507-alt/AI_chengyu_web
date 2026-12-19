import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { clientIp, EMAIL_RE, sendGmail, siteOrigin, tooMany } from "@/lib/mailer";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Quên mật khẩu: tạo link khôi phục bằng quyền quản trị rồi gửi qua Gmail của nhóm
 * (không bị giới hạn email của Supabase). Gmail lỗi -> thử lại bằng email của Supabase.
 * Luôn trả ok (không tiết lộ email có tồn tại hay không).
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; lang?: string };
  const email = String(body.email || "").trim().toLowerCase();
  const zh = body.lang === "zh";
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
  if (tooMany(`rc:${email}`, 1, 60_000) || tooMany(`rcip:${clientIp(req)}`, 6, 10 * 60_000)) {
    return NextResponse.json({ error: "RATE" }, { status: 429 });
  }
  const origin = siteOrigin(req);
  const admin = createAdminClient();

  if (admin && process.env.GMAIL_APP_PASSWORD) {
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
    if (error || !data?.properties?.hashed_token) {
      // email chưa đăng ký -> vẫn trả ok
      if (error && !/not found|no user/i.test(error.message)) console.error("[recover] generateLink:", error.message);
      return NextResponse.json({ ok: true });
    }
    const link = `${origin}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery&next=/reset-password`;
    const title = zh ? "重置你的密码" : "Đặt lại mật khẩu";
    const intro = zh
      ? "我们收到了为你的 成语之洋 账号重置密码的请求。点击下面的按钮设置新密码（链接 1 小时内有效，只能使用一次）。"
      : "Chúng mình nhận được yêu cầu đặt lại mật khẩu cho tài khoản 成语之洋 · Chengyu Ocean của bạn. Bấm nút dưới đây để đặt mật khẩu mới (link có hiệu lực trong 1 giờ và chỉ dùng được 1 lần).";
    const btn = zh ? "设置新密码" : "Đặt mật khẩu mới";
    const ignore = zh ? "如果不是你本人操作，请忽略这封邮件。" : "Nếu không phải bạn yêu cầu, hãy bỏ qua email này.";
    try {
      await sendGmail({
        to: email,
        subject: `[Chengyu Ocean] ${title}`,
        text: `${intro}\n\n${link}\n\n${ignore}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:3px solid #0D1B2A;padding:24px;background:#FFF8E7">
<h2 style="margin:0 0 12px;color:#0B3D91">成语之洋 · ${esc(title)}</h2>
<p style="color:#0D1B2A;line-height:1.6">${esc(intro)}</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#FF6B35;color:#0D1B2A;font-weight:bold;padding:12px 22px;border:3px solid #0D1B2A;text-decoration:none;display:inline-block">${esc(btn)}</a></p>
<p style="color:#555;font-size:12px;word-break:break-all">${esc(link)}</p>
<p style="color:#555;font-size:12px">${esc(ignore)}</p></div>`,
      });
      return NextResponse.json({ ok: true, via: "gmail" });
    } catch (e) {
      console.error("[recover] Gmail lỗi, chuyển sang email Supabase:", (e as Error).message);
    }
  }

  // Dự phòng: email mặc định của Supabase
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/reset-password` });
  if (error) {
    console.error("[recover] Supabase:", error.message);
    if (/rate|429|seconds/i.test(error.message)) return NextResponse.json({ error: "RATE" }, { status: 429 });
  }
  return NextResponse.json({ ok: true, via: "supabase" });
}
