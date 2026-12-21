import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Các trang không cần đăng nhập
const PUBLIC_PATHS = ["/login", "/signup", "/auth", "/api/auth", "/terms", "/privacy", "/reset-password"];

// Địa chỉ cũ -> địa chỉ chính mới (giữ nguyên đường dẫn và tham số)
const OLD_HOSTS = ["ai-chengyu-web.vercel.app"];
const MAIN_HOST = "chengyu-ocean.vercel.app";

export async function proxy(request: NextRequest) {
  const host = (request.headers.get("host") || "").toLowerCase();
  if (OLD_HOSTS.includes(host)) {
    const to = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${MAIN_HOST}`);
    return NextResponse.redirect(to, 308);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Chế độ demo (chưa cấu hình Supabase): cho qua hết
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Làm mới session + xác thực người dùng.
  // getClaims() kiểm tra chữ ký JWT ngay tại máy chủ (khoá công khai được cache) nên không tốn
  // một lượt gọi sang Supabase Auth cho mỗi request như getUser().
  const { data: claimData } = await supabase.auth.getClaims();
  const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && !isPublic) {
    // API: trả 401; trang: chuyển về /login (bắt buộc đăng nhập)
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = path !== "/" ? `?next=${encodeURIComponent(path + request.nextUrl.search)}` : "";
    return NextResponse.redirect(login);
  }

  if (user && (path === "/login" || path === "/signup") && !request.nextUrl.searchParams.has("mode")) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return NextResponse.redirect(home);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/strokes|sounds/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|mp3|md)$).*)",
  ],
};
