import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { IS_DEMO } from "@/lib/env";
import { isResponse, requireUser } from "@/lib/api";

/**
 * Streak "ra khơi": gọi 1 lần mỗi khi người dùng mở web.
 * Ngày tính theo giờ địa phương của người dùng (client gửi lên "today" dạng YYYY-MM-DD).
 * Bảng user_streaks (migration 003). Chưa có bảng -> trả { available: false } để client tự đếm.
 */
function addDays(d: string, n: number) {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { today } = (await req.json().catch(() => ({}))) as { today?: string };
  if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return NextResponse.json({ error: "today?" }, { status: 400 });
  if (IS_DEMO) return NextResponse.json({ available: false });

  const supabase = await createClient();
  const { data, error } = await supabase.from("user_streaks").select("streak_count, best_streak, last_active_date").eq("user_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ available: false });

  let count = 1;
  let best = 1;
  if (data) {
    const last = String(data.last_active_date);
    if (last === today) return NextResponse.json({ available: true, count: data.streak_count, best: data.best_streak });
    count = last === addDays(today, -1) ? data.streak_count + 1 : 1;
    best = Math.max(data.best_streak || 1, count);
    await supabase.from("user_streaks").update({ streak_count: count, best_streak: best, last_active_date: today, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  } else {
    await supabase.from("user_streaks").insert({ user_id: user.id, streak_count: 1, best_streak: 1, last_active_date: today });
  }
  return NextResponse.json({ available: true, count, best });
}
