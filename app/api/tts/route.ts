import { NextResponse, type NextRequest } from "next/server";
import { isResponse, requireUser } from "@/lib/api";
import { defaultVoice, hasAzure, isVoice, RATES, speech, type RateKey } from "@/lib/tts";
import { tooMany } from "@/lib/mailer";

/** Phát âm tiếng Trung (Azure Speech, có lưu sẵn). GET ?text=...&voice=...&rate=normal|slow */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  if (!hasAzure()) return NextResponse.json({ error: "NO_AZURE" }, { status: 503 });
  const sp = req.nextUrl.searchParams;
  const text = (sp.get("text") || "").trim();
  if (!text || text.length > 160 || !/[\u3400-\u9fff]/.test(text)) return NextResponse.json({ error: "INVALID_TEXT" }, { status: 400 });
  const v = sp.get("voice") || "";
  const voice = isVoice(v) ? v : defaultVoice();
  const rate = (sp.get("rate") || "normal") in RATES ? (sp.get("rate") as RateKey) : "normal";
  // chống lạm dụng hạn mức miễn phí: tối đa 120 lần tạo / 10 phút / người
  if (tooMany(`tts:${user.id}`, 120, 10 * 60_000)) return NextResponse.json({ error: "RATE" }, { status: 429 });
  try {
    const { audio, cached } = await speech(text, voice, rate);
    return new NextResponse(new Uint8Array(audio), {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=31536000, immutable", "x-tts-cache": cached ? "hit" : "miss" },
    });
  } catch (e) {
    console.error("[tts]", (e as Error).message);
    return NextResponse.json({ error: "TTS_FAILED" }, { status: 502 });
  }
}
