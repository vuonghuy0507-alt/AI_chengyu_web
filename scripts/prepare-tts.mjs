/**
 * Chuẩn bị mô hình giọng đọc Kokoro (mã nguồn mở, Apache 2.0) trước khi build.
 * - Tải bản int8 từ GitHub (k2-fsa/sherpa-onnx releases) -> thư mục tts-model/ (không đưa vào git).
 * - Chỉ giữ 2 giọng nhóm đã chọn: nữ = zf_047 (sid 30), nam = zm_066 (sid 90); các giọng khác xóa trắng
 *   rồi nén gzip (52MB -> <1MB). Máy chủ giải nén vào /tmp khi chạy.
 * - Ghép thêm tts/lexicon-idioms.txt: cách đọc 11.7k thành ngữ lấy từ cột pinyin của kho (đọc đúng chữ đa âm).
 * Lỗi ở đây KHÔNG làm hỏng build: web tự quay về giọng đọc của trình duyệt.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import { Readable } from "node:stream";

const URL_ = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_1.tar.bz2";
const ROOT = process.cwd();
const OUT = path.join(ROOT, "tts-model");
const PREFIX = "kokoro-int8-multi-lang-v1_1/";
const NEED = ["model.int8.onnx", "tokens.txt", "lexicon-zh.txt", "phone-zh.fst", "date-zh.fst", "number-zh.fst", "voices.bin", "LICENSE"];
const KEEP_SIDS = [30, 90];
const N_SPK = 103;
const SPK_FLOATS = 510 * 256;

const done = () => ["model.int8.onnx", "voices.bin.gz", "lexicon.txt", "tokens.txt"].every((f) => fs.existsSync(path.join(OUT, f)));

async function extractWithTar(tmp) {
  execFileSync("tar", ["-xjf", tmp, "-C", OUT, "--strip-components=1", ...NEED.map((f) => PREFIX + f)], { stdio: "inherit" });
}

async function extractWithJs(tmp) {
  const bz2 = (await import("unbzip2-stream")).default;
  const tarStream = (await import("tar-stream")).default;
  const ex = tarStream.extract();
  await new Promise((resolve, reject) => {
    ex.on("entry", (h, stream, next) => {
      const name = h.name.startsWith(PREFIX) ? h.name.slice(PREFIX.length) : h.name;
      if (h.type === "file" && NEED.includes(name)) {
        const w = fs.createWriteStream(path.join(OUT, name));
        stream.pipe(w);
        w.on("finish", next);
        w.on("error", reject);
      } else {
        stream.on("end", next);
        stream.resume();
      }
    });
    ex.on("finish", resolve);
    ex.on("error", reject);
    fs.createReadStream(tmp).pipe(bz2()).pipe(ex);
  });
}

async function main() {
  if (done()) return console.log("[tts] mô hình đã sẵn sàng, bỏ qua tải");
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = path.join(OUT, "model.tar.bz2");
  const t0 = Date.now();
  console.log("[tts] đang tải mô hình Kokoro int8 từ GitHub…");
  const r = await fetch(URL_);
  if (!r.ok || !r.body) throw new Error(`tải lỗi ${r.status}`);
  await new Promise((res, rej) => Readable.fromWeb(r.body).pipe(fs.createWriteStream(tmp)).on("finish", res).on("error", rej));
  console.log(`[tts] tải xong ${(fs.statSync(tmp).size / 1e6).toFixed(0)}MB trong ${((Date.now() - t0) / 1000).toFixed(0)}s, đang giải nén…`);
  try {
    await extractWithTar(tmp);
  } catch (e) {
    console.log("[tts] không dùng được tar hệ thống, giải nén bằng JS:", e.message);
    await extractWithJs(tmp);
  }
  fs.rmSync(tmp, { force: true });

  // Giữ 2 giọng, xóa trắng phần còn lại, nén gzip
  const vb = fs.readFileSync(path.join(OUT, "voices.bin"));
  if (vb.length !== N_SPK * SPK_FLOATS * 4) throw new Error("voices.bin sai kích thước: " + vb.length);
  const z = Buffer.alloc(vb.length);
  for (const sid of KEEP_SIDS) vb.copy(z, sid * SPK_FLOATS * 4, sid * SPK_FLOATS * 4, (sid + 1) * SPK_FLOATS * 4);
  fs.writeFileSync(path.join(OUT, "voices.bin.gz"), zlib.gzipSync(z, { level: 9 }));
  fs.rmSync(path.join(OUT, "voices.bin"));

  // Lexicon = gốc + cách đọc thành ngữ từ kho
  const extra = fs.readFileSync(path.join(ROOT, "tts", "lexicon-idioms.txt"), "utf8");
  fs.writeFileSync(path.join(OUT, "lexicon.txt"), fs.readFileSync(path.join(OUT, "lexicon-zh.txt"), "utf8").trimEnd() + "\n" + extra);
  fs.rmSync(path.join(OUT, "lexicon-zh.txt"));
  console.log(`[tts] xong sau ${((Date.now() - t0) / 1000).toFixed(0)}s`, fs.readdirSync(OUT));
}

main().catch((e) => {
  console.warn("[tts] KHÔNG chuẩn bị được mô hình giọng đọc (web sẽ dùng giọng trình duyệt):", e.message);
});
