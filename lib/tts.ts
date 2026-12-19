import "server-only";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { Mp3Encoder } from "@breezystack/lamejs";
import { readBinary, writeBinary } from "@/lib/store";

/**
 * Giọng đọc tiếng Trung chạy NGAY TRÊN MÁY CHỦ của web — mô hình mã nguồn mở Kokoro v1.1 (Apache 2.0)
 * qua sherpa-onnx, không cần tài khoản/khóa dịch vụ nào.
 * - 2 giọng nhóm đã chọn: nữ = zf_047 (sid 30), nam = zm_066 (sid 90).
 * - Mỗi (giọng, câu) chỉ tạo 1 lần, mp3 lưu ở Supabase Storage app-data/tts/kokoro/... -> lần sau phát ngay.
 * - Mô hình được chuẩn bị lúc build bởi scripts/prepare-tts.mjs (thư mục tts-model/).
 */
export const VOICES = { female: 30, male: 90 } as const;
export type Voice = keyof typeof VOICES;

const MODEL_DIR = path.join(process.cwd(), "tts-model");
type Tts = { generate(o: { text: string; sid: number; speed: number }): { samples: Float32Array; sampleRate: number } };
const g = globalThis as unknown as { __kokoro?: Tts | null };

export function hasLocalTts() {
  return fs.existsSync(path.join(MODEL_DIR, "model.int8.onnx")) && fs.existsSync(path.join(MODEL_DIR, "voices.bin.gz"));
}

function engine(): Tts {
  if (g.__kokoro) return g.__kokoro;
  // giải nén file giọng ra /tmp (thư mục ghi được duy nhất trên Vercel)
  const voices = path.join("/tmp", "kokoro-voices.bin");
  if (!fs.existsSync(voices)) fs.writeFileSync(voices, zlib.gunzipSync(fs.readFileSync(path.join(MODEL_DIR, "voices.bin.gz"))));
  const req = createRequire(import.meta.url);
  const sherpa = req("sherpa-onnx-node") as { OfflineTts: new (cfg: unknown) => Tts };
  const m = (f: string) => path.join(MODEL_DIR, f);
  g.__kokoro = new sherpa.OfflineTts({
    model: {
      kokoro: { model: m("model.int8.onnx"), voices, tokens: m("tokens.txt"), lexicon: m("lexicon.txt") },
      numThreads: 2,
      debug: false,
      provider: "cpu",
    },
    maxNumSentences: 1,
    ruleFsts: [m("phone-zh.fst"), m("date-zh.fst"), m("number-zh.fst")].join(","),
  });
  return g.__kokoro;
}

function toMp3(samples: Float32Array, sampleRate: number): Buffer {
  const enc = new Mp3Encoder(1, sampleRate, 48);
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767)));
  const out: Buffer[] = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const b = enc.encodeBuffer(pcm.subarray(i, i + 1152));
    if (b.length) out.push(Buffer.from(b));
  }
  out.push(Buffer.from(enc.flush()));
  return Buffer.concat(out);
}

/** Lấy mp3 (ưu tiên bản đã lưu), tạo mới nếu chưa có */
export async function speech(text: string, voice: Voice): Promise<{ audio: Buffer; cached: boolean }> {
  const clean = text.replace(/\s+/g, " ").trim();
  const key = createHash("sha1").update(clean).digest("hex");
  const file = `tts/kokoro/${voice}/${key}.mp3`;
  const hit = await readBinary(file);
  if (hit && hit.length > 0) return { audio: hit, cached: true };
  const a = engine().generate({ text: clean, sid: VOICES[voice], speed: 0.95 });
  const audio = toMp3(a.samples, a.sampleRate);
  await writeBinary(file, audio, "audio/mpeg").catch(() => {});
  return { audio, cached: false };
}
