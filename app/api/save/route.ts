import { NextResponse } from "next/server";
import { setSaved } from "@/lib/data";
import { errorJson, isResponse, requireUser } from "@/lib/api";

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { idiomId, save } = (await req.json().catch(() => ({}))) as { idiomId?: string; save?: boolean };
  if (!idiomId) return errorJson("Thiếu idiomId", 400);
  try {
    await setSaved(user.id, String(idiomId), save !== false);
    return NextResponse.json({ ok: true, saved: save !== false });
  } catch (e) {
    return errorJson("Không lưu được: " + (e as Error).message);
  }
}
