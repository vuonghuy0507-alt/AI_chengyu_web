import { NextResponse, type NextRequest } from "next/server";
import { isResponse, requireUser } from "@/lib/api";
import { hasLocalTts, speech, type Voice } from "@/lib/tts";
import { tooMany } from "@/lib/mailer";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Phát âm tiếng Trung (Kokoro chạy trên máy chủ, có lưu sẵn). GET ?text=...&voice=female|male */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  if (!hasLocalTts()) return NextResponse.json({ error: "NO_TTS" }, { status: 503 });
  const sp = req.nextUrl.searchParams;
  const text = (sp.get("text") || "").trim();
  if (!text || text.length > 160 || !/[\u3400-\u9fff]/.test(text)) return NextResponse.json({ error: "INVALID_TEXT" }, { status: 400 });
  const voice: Voice = sp.get("voice") === "male" ? "male" : "female";
  // chống lạm dụng: tối đa 120 lần / 10 phút / người
  if (tooMany(`tts:${user.id}`, 120, 10 * 60_000)) return NextResponse.json({ error: "RATE" }, { status: 429 });
  try {
    const { audio, cached } = await speech(text, voice);
    return new NextResponse(new Uint8Array(audio), {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=31536000, immutable", "x-tts-cache": cached ? "hit" : "miss" },
    });
  } catch (e) {
    console.error("[tts]", (e as Error).message);
    return NextResponse.json({ error: "TTS_FAILED" }, { status: 502 });
  }
}
