import { NextResponse } from "next/server";
import { addToDefault, removeEverywhere } from "@/lib/flashdata";
import { errorJson, isResponse, requireUser } from "@/lib/api";

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { idiomId, save } = (await req.json().catch(() => ({}))) as { idiomId?: string; save?: boolean };
  if (!idiomId) return errorJson("Thiếu idiomId", 400);
  try {
    // lưu nhanh -> vào "Bộ thẻ chung"; bỏ lưu -> bỏ khỏi mọi bộ
    if (save !== false) await addToDefault(user.id, String(idiomId));
    else await removeEverywhere(user.id, String(idiomId));
    return NextResponse.json({ ok: true, saved: save !== false });
  } catch (e) {
    return errorJson("Không lưu được: " + (e as Error).message);
  }
}
