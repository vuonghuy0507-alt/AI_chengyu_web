import "server-only";
import { createHash } from "node:crypto";
import { readBinary, writeBinary } from "@/lib/store";
import { TTS_VOICES, type VoiceId } from "@/lib/ttsVoices";

export { TTS_VOICES, type VoiceId };

/**
 * Đọc tiếng Trung bằng Azure Speech (gói miễn phí F0: 0,5 triệu ký tự/tháng).
 * - Gọi REST API chính thức: https://{region}.tts.speech.microsoft.com/cognitiveservices/v1
 * - Mỗi (giọng, tốc độ, câu) chỉ tạo 1 lần rồi lưu mp3 vào Supabase Storage -> lần sau không tốn ký tự.
 * Biến môi trường: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (vd southeastasia), AZURE_TTS_VOICE (giọng mặc định).
 */

export const RATES = { normal: "0%", slow: "-25%" } as const;
export type RateKey = keyof typeof RATES;

export function hasAzure() {
  return !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);
}
export function defaultVoice(): VoiceId {
  const v = process.env.AZURE_TTS_VOICE;
  return (TTS_VOICES.find((x) => x.id === v)?.id || "zh-CN-XiaoxiaoNeural") as VoiceId;
}
export function isVoice(v: string): v is VoiceId {
  return TTS_VOICES.some((x) => x.id === v);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

async function azure(text: string, voice: VoiceId, rate: RateKey): Promise<Buffer> {
  const region = process.env.AZURE_SPEECH_REGION!.trim();
  const ssml = `<speak version='1.0' xml:lang='zh-CN'><voice xml:lang='zh-CN' name='${voice}'><prosody rate='${RATES[rate]}'>${esc(text)}</prosody></voice></speak>`;
  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!.trim(),
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "chengyu-ocean",
    },
    body: ssml,
  });
  if (!r.ok) throw new Error(`Azure TTS ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Lấy mp3 (ưu tiên bản đã lưu), tạo mới nếu chưa có */
export async function speech(text: string, voice: VoiceId, rate: RateKey): Promise<{ audio: Buffer; cached: boolean }> {
  const clean = text.replace(/\s+/g, " ").trim();
  const key = createHash("sha1").update(clean).digest("hex");
  const path = `tts/${voice}/${rate}/${key}.mp3`;
  const hit = await readBinary(path);
  if (hit && hit.length > 0) return { audio: hit, cached: true };
  const audio = await azure(clean, voice, rate);
  await writeBinary(path, audio, "audio/mpeg").catch(() => {});
  return { audio, cached: false };
}
