import { NextResponse } from "next/server";
import { addFeedback, getIdiom } from "@/lib/data";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { submitBug } from "@/lib/reports";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Báo lỗi ở trang tra thành ngữ -> lưu + cập nhật file Excel "Báo lỗi" + gửi email */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { idiomId, content } = (await req.json().catch(() => ({}))) as { idiomId?: string; content?: string };
  const text = (content || "").trim().slice(0, 2000);
  if (!text) return errorJson("Nội dung trống", 400);
  try {
    const idiom = idiomId ? await getIdiom(String(idiomId)).catch(() => null) : null;
    // vẫn ghi vào bảng feedback cũ nếu có (không bắt buộc)
    await addFeedback(user.id, idiomId || null, text).catch(() => {});
    const r = await submitBug({
      created_at: new Date().toISOString(),
      user_id: user.id,
      email: user.email || null,
      name: user.name || null,
      idiom_id: idiomId ? String(idiomId) : null,
      hanzi: idiom?.hanzi || null,
      content: text,
    });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[feedback]", (e as Error).message);
    return errorJson("Chưa gửi được báo lỗi, bạn thử lại sau nhé");
  }
}
