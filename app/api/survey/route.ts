import { NextResponse } from "next/server";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { submitSurvey } from "@/lib/reports";
import { SURVEY, type SurveyAnswers } from "@/lib/survey";

export const runtime = "nodejs";
export const maxDuration = 30;

/** "Ý kiến người dùng": câu hỏi lựa chọn + 1–5 sao + góp ý -> file Excel riêng + email */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const b = (await req.json().catch(() => ({}))) as { answers?: SurveyAnswers; rating?: number; comment?: string; lang?: string };
  const answers: SurveyAnswers = {};
  for (const q of SURVEY) {
    const v = Number(b.answers?.[q.id]);
    if (Number.isInteger(v) && v >= 0 && v < q.options.length) answers[q.id] = v;
  }
  const rating = Math.max(0, Math.min(5, Math.round(Number(b.rating) || 0)));
  const comment = String(b.comment || "").trim().slice(0, 2000);
  if (!Object.keys(answers).length && !rating && !comment) return errorJson("Bạn chưa chọn/nhập gì", 400);
  try {
    const r = await submitSurvey({
      created_at: new Date().toISOString(),
      user_id: user.id,
      email: user.email || null,
      name: user.name || null,
      lang: b.lang === "zh" ? "zh" : "vi",
      answers,
      rating,
      comment,
    });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[survey]", (e as Error).message);
    return errorJson("Chưa gửi được ý kiến, bạn thử lại sau nhé");
  }
}
