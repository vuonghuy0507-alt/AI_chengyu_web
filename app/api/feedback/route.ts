import { NextResponse } from "next/server";
import { addFeedback } from "@/lib/data";
import { errorJson, isResponse, requireUser } from "@/lib/api";

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { idiomId, content } = (await req.json().catch(() => ({}))) as { idiomId?: string; content?: string };
  const text = (content || "").trim().slice(0, 2000);
  if (!text) return errorJson("Nội dung trống", 400);
  try {
    await addFeedback(user.id, idiomId || null, text);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorJson("Chưa gửi được báo lỗi (đã chạy file SQL 002 chưa?): " + (e as Error).message);
  }
}
