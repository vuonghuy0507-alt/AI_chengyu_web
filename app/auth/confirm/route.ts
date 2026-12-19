import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Link trong email (đặt lại mật khẩu do web tự gửi qua Gmail) trỏ về đây
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const token_hash = sp.get("token_hash");
  const type = (sp.get("type") || "recovery") as EmailOtpType;
  const next = sp.get("next") || "/";
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (token_hash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(new URL(safe, request.url));
    console.error("[auth/confirm]", error.message);
  }
  return NextResponse.redirect(new URL("/login?mode=forgot&expired=1", request.url));
}
