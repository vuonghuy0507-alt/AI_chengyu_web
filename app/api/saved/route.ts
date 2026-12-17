import { NextResponse } from "next/server";
import { listSaved } from "@/lib/data";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";

export async function GET() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const items = await listSaved(user.id);
  await ensureHanviet(items);
  return NextResponse.json({
    items: items.map((i) => ({ ...i, hanviet: hanvietOf(i.hanzi, i.pinyin) })),
  });
}
