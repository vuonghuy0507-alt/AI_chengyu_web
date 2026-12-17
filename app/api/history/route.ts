import { NextResponse } from "next/server";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { clearHistory, getHistory, removeHistory } from "@/lib/history";

export async function GET() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  try {
    return NextResponse.json({ items: await getHistory(user.id) }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { action, id } = (await req.json().catch(() => ({}))) as { action?: string; id?: string };
  try {
    if (action === "clear") await clearHistory(user.id);
    else if (action === "remove" && id) await removeHistory(user.id, String(id));
    else return errorJson("action", 400);
    return NextResponse.json({ ok: true });
  } catch {
    return errorJson("Không cập nhật được lịch sử");
  }
}
