import { NextResponse, type NextRequest } from "next/server";
import { getIdiomsByHanzi, searchIdioms } from "@/lib/data";

const POPULAR = ["画蛇添足","守株待兔","掩耳盗铃","亡羊补牢","对牛弹琴","井底之蛙","刻舟求剑","半途而废","一石二鸟","卧薪尝胆","自相矛盾","塞翁失马"];
import { isResponse, requireUser } from "@/lib/api";

export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const q = req.nextUrl.searchParams.get("q") || "";
  const limit = Math.min(Number(req.nextUrl.searchParams.get("limit")) || 12, 40);
  const results = q.trim() ? await searchIdioms(q, limit) : await getIdiomsByHanzi(POPULAR);
  return NextResponse.json({ results });
}
