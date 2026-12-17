import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Đổi ảnh đại diện mà KHÔNG cần chạy SQL: máy chủ tự tạo kho ảnh "avatars" (công khai) nếu chưa có,
 * tải ảnh lên bằng quyền quản trị rồi ghi đường dẫn vào hồ sơ người dùng.
 * Trình duyệt đã đổi ảnh (PNG/JPG/WEBP/GIF/BMP/AVIF...) sang WEBP/JPEG 512px trước khi gửi.
 */
export async function POST(req: Request) {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "no_admin" }, { status: 503 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (!/^image\/(png|jpe?g|webp|gif|bmp|avif)$/.test(file.type)) return NextResponse.json({ error: "type" }, { status: 400 });
  if (file.size > 3 * 1024 * 1024) return NextResponse.json({ error: "size" }, { status: 400 });

  // tạo kho ảnh nếu chưa có
  const { data: bucket } = await admin.storage.getBucket("avatars");
  if (!bucket) {
    const { error } = await admin.storage.createBucket("avatars", { public: true, fileSizeLimit: 3 * 1024 * 1024 });
    if (error && !/already exists/i.test(error.message)) {
      console.error("[avatar] createBucket", error.message);
      return NextResponse.json({ error: "bucket" }, { status: 500 });
    }
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/avatar-${Date.now()}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  const up = await admin.storage.from("avatars").upload(path, buf, { upsert: true, contentType: file.type });
  if (up.error) {
    console.error("[avatar] upload", up.error.message);
    return NextResponse.json({ error: "upload" }, { status: 500 });
  }
  const url = admin.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  const { error } = await admin.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, avatar_url: url } });
  if (error) {
    console.error("[avatar] updateUser", error.message);
    return NextResponse.json({ error: "profile" }, { status: 500 });
  }
  return NextResponse.json({ url });
}
