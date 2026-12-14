// scripts/ai_translate.ts
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';

// Đọc biến môi trường từ .env.local
config({ path: '.env.local' });

// ======================= CẤU HÌNH =======================
const BATCH_SIZE = 10;                   // Số thành ngữ xử lý mỗi lượt
const MODEL_NAME = 'gemini-3.5-flash-lite';
const MAX_KEYS = 10;                     // Quét GEMINI_API_KEY_1 ... GEMINI_API_KEY_10
const DELAY_BETWEEN_BATCHES_MS = 2000;   // Nghỉ giữa các lượt để hạn chế rate limit
const MAX_CONSECUTIVE_FAILURES = 5;      // Dừng nếu lỗi (không phải lỗi hết key) liên tiếp quá số lần này

// ======================= KIỂU DỮ LIỆU =======================
interface IdiomRecord {
  id: string | number;
  hanzi: string;
  meaning_cn: string;
}

interface AiResult {
  id: string | number;
  meaning_vi: string;
  example_hanzi: string;
  example_vi: string;
}

/** Lỗi đặc biệt: tất cả key đều bị 429/503 -> phải dừng script */
class AllKeysExhaustedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AllKeysExhaustedError';
  }
}

// ======================= KHỞI TẠO CLIENT =======================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong .env.local');
  process.exit(1);
}

/**
 * Quét GEMINI_API_KEY_1 đến GEMINI_API_KEY_10, thu thập các key có giá trị.
 * Lưu kèm số thứ tự gốc để log "Key #n" luôn khớp với tên biến trong .env.local.
 */
const keyPool: { keyNumber: number; client: GoogleGenAI }[] = [];
for (let i = 1; i <= MAX_KEYS; i++) {
  const apiKey = process.env[`GEMINI_API_KEY_${i}`]?.trim();
  if (apiKey) keyPool.push({ keyNumber: i, client: new GoogleGenAI({ apiKey }) });
}

if (keyPool.length === 0) {
  console.error('❌ Không tìm thấy GEMINI_API_KEY_1 ... GEMINI_API_KEY_10 nào trong .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Vị trí key đang dùng trong keyPool. Giữ nguyên giữa các batch: key nào còn chạy tốt thì dùng tiếp.
let currentIndex = 0;

console.log(`🔑 Đã nạp ${keyPool.length} API key. Model: ${MODEL_NAME}`);

// ======================= HÀM TIỆN ÍCH =======================
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Xác định mã lỗi 429 / 503 từ lỗi của SDK.
 * Ưu tiên đọc err.status / err.code, nếu không có thì dò trong message.
 * @returns 429, 503 hoặc null nếu là lỗi khác.
 */
function getRotatableStatus(err: unknown): 429 | 503 | null {
  const e = err as { status?: number | string; code?: number | string; message?: string };
  const status = Number(e?.status ?? e?.code);
  if (status === 429) return 429;
  if (status === 503) return 503;

  const msg = String(e?.message ?? '');
  if (/\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (/\b503\b|UNAVAILABLE|overloaded/i.test(msg)) return 503;
  return null;
}

/** Xây dựng prompt gửi cho AI, nội suy dữ liệu của batch hiện tại. */
function buildPrompt(records: IdiomRecord[]): string {
  return `Bạn là chuyên gia từ điển tiếng Trung. Dịch nghĩa sang tiếng Việt tự nhiên (cột meaning_vi).
ĐẶC BIỆT: Tạo 3 câu ví dụ tiếng Trung (cột example_hanzi, ngăn cách bằng dấu |) và dịch 3 câu đó sang tiếng Việt (cột example_vi, ngăn cách bằng dấu |).
Ba câu ví dụ BẮT BUỘC tuân theo 3 phong cách:

* Câu 1: Văn viết (Trang trọng, nghị luận).
* Câu 2: Trung tính (Giao tiếp công việc, đời sống).
* Câu 3: Khẩu ngữ (Suồng sã, thân mật).
Trả về ĐÚNG định dạng JSON mảng object gồm: id, meaning_vi, example_hanzi, example_vi. Không bọc trong markdown.

--- MẪU THAM KHẢO ---
Input: {"id": "1", "hanzi": "画蛇添足", "meaning_cn": "比喻做多余的事"}
Output: {"id": "1", "meaning_vi": "Vẽ rắn thêm chân, chỉ việc làm thừa thãi khiến hỏng cả việc.", "example_hanzi": "这篇文章已经够好了，你再加一段就是画蛇添足。 | 他做事总是画蛇添足，反而把简单的事情搞复杂了。 | 你的建议真是画蛇添足，我们根本不需要。", "example_vi": "Bài văn này đã đủ hay rồi, mày thêm một đoạn nữa chính là vẽ rắn thêm chân. | Anh ấy làm việc luôn vẽ rắn thêm chân, ngược lại biến việc đơn giản thành phức tạp. | Lời đề nghị của bạn thật sự là vẽ rắn thêm chân, chúng tôi hoàn toàn không cần."}
Dữ liệu đầu vào cần xử lý:
${JSON.stringify(records.map((r) => ({ id: r.id, hanzi: r.hanzi, meaning_cn: r.meaning_cn })))}`;
}

/**
 * Gọi Gemini với cơ chế xoay vòng key.
 * - Gặp 429/503: in log, chuyển sang key kế tiếp và thử lại.
 * - Thử hết tất cả key mà vẫn lỗi: ném AllKeysExhaustedError.
 * - Lỗi khác (400, 401, ...): ném thẳng ra ngoài, không xoay key.
 */
async function generateWithKeyRotation(prompt: string): Promise<string> {
  const total = keyPool.length;

  for (let attempt = 0; attempt < total; attempt++) {
    const { keyNumber, client } = keyPool[currentIndex];
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: { responseMimeType: 'application/json' }, // Ép AI trả về JSON
      });

      const text = response.text;
      if (!text) throw new Error('AI không trả về nội dung nào.');
      return text;
    } catch (err) {
      const status = getRotatableStatus(err);
      if (status === null) throw err; // Không phải lỗi hạn mức/quá tải -> để tầng trên xử lý

      // Chuyển sang key kế tiếp (vòng tròn)
      const nextIndex = (currentIndex + 1) % total;
      const nextKeyNumber = keyPool[nextIndex].keyNumber;
      const reason =
        status === 429
          ? 'Hết hạn mức gọi API trong ngày'
          : 'Máy chủ Google đang quá tải/Nghẽn mạng';

      // Chỉ in dòng "Đang chuyển sang" khi còn key chưa thử trong lần gọi này
      if (attempt < total - 1) {
        console.warn(`⚠️ Key #${keyNumber} báo lỗi ${status} (${reason}). Đang chuyển sang Key #${nextKeyNumber}...`);
      } else {
        console.warn(`⚠️ Key #${keyNumber} báo lỗi ${status} (${reason}).`);
      }
      currentIndex = nextIndex;
    }
  }

  throw new AllKeysExhaustedError(`🛑 Đã thử toàn bộ ${total} key nhưng đều thất bại. Dừng script.`);
}

/**
 * Parse JSON do AI trả về. Phòng hờ trường hợp AI vẫn bọc trong ```json ... ```.
 * Ném lỗi nếu định dạng không hợp lệ.
 */
function parseAiResponse(rawText: string): AiResult[] {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(
      `AI trả về JSON không hợp lệ: ${(err as Error).message}\n--- Nội dung gốc ---\n${rawText}`
    );
  }

  if (!Array.isArray(parsed)) {
    throw new Error('AI trả về JSON nhưng không phải là một mảng.');
  }

  // Kiểm tra từng phần tử có đủ các key bắt buộc không
  const results: AiResult[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === 'object' &&
      'id' in item &&
      typeof (item as AiResult).meaning_vi === 'string' &&
      typeof (item as AiResult).example_hanzi === 'string' &&
      typeof (item as AiResult).example_vi === 'string'
    ) {
      results.push(item as AiResult);
    } else {
      console.warn('⚠️ Bỏ qua phần tử sai cấu trúc:', JSON.stringify(item));
    }
  }
  return results;
}

// ======================= XỬ LÝ MỘT BATCH =======================
/**
 * Xử lý 1 lượt: lấy dữ liệu -> gọi AI -> cập nhật Supabase.
 * @returns số dòng cập nhật thành công, hoặc -1 nếu không còn dữ liệu để xử lý
 */
async function processBatch(): Promise<number> {
  // 1. Lấy 10 dòng chưa có nghĩa tiếng Việt VÀ chưa có char_breakdown
  //    (char_breakdown != null là các câu "xịn" làm tay -> không được ghi đè)
  const { data, error } = await supabase
    .from('idioms')
    .select('id, hanzi, meaning_cn')
    .is('meaning_vn', null)
    .is('char_breakdown', null)
    .limit(BATCH_SIZE);

  if (error) {
    throw new Error(`Lỗi khi lấy dữ liệu từ Supabase: ${error.message}`);
  }

  const records = (data ?? []) as IdiomRecord[];
  if (records.length === 0) return -1; // Hết dữ liệu

  console.log(`📥 Lấy được ${records.length} thành ngữ. Đang gọi AI (Key #${keyPool[currentIndex].keyNumber})...`);

  // 2. Gọi Gemini (có xoay vòng key)
  const rawText = await generateWithKeyRotation(buildPrompt(records));

  // 3. Parse JSON (ném lỗi nếu sai định dạng)
  const results = parseAiResponse(rawText);

  // Chỉ chấp nhận id nằm trong batch hiện tại (tránh AI tự bịa id)
  const validIds = new Set(records.map((r) => String(r.id)));

  // 4. Cập nhật từng dòng theo id
  let successCount = 0;
  for (const item of results) {
    if (!validIds.has(String(item.id))) {
      console.warn(`⚠️ id ${item.id} không thuộc batch hiện tại, bỏ qua.`);
      continue;
    }

    const { error: updateError } = await supabase
      .from('idioms')
      .update({
        meaning_vn: item.meaning_vi,
        example_hanzi: item.example_hanzi,
        example_vi: item.example_vi,
      })
      .eq('id', item.id)
      .is('char_breakdown', null); // Chốt chặn thứ 2: không bao giờ ghi đè dòng đã có char_breakdown

    if (updateError) {
      console.error(`❌ Lỗi cập nhật id ${item.id}: ${updateError.message}`);
    } else {
      successCount++;
    }
  }

  console.log(`✅ Cập nhật thành công ${successCount}/${records.length} dòng.`);
  return successCount;
}

// ======================= HÀM CHÍNH =======================
async function main() {
  console.log('🚀 Bắt đầu dịch thành ngữ bằng AI...');

  let totalUpdated = 0;
  let consecutiveFailures = 0;

  while (true) {
    try {
      const updated = await processBatch();

      if (updated === -1) {
        console.log('🎉 Đã xử lý hết tất cả thành ngữ chưa có nghĩa tiếng Việt.');
        break;
      }

      totalUpdated += updated;
      // Batch chạy xong nhưng không cập nhật được dòng nào -> tính là thất bại (tránh lặp vô hạn)
      consecutiveFailures = updated === 0 ? consecutiveFailures + 1 : 0;
    } catch (err) {
      // Tất cả key đều lỗi -> dừng hẳn
      if (err instanceof AllKeysExhaustedError) {
        console.error(err.message);
        break;
      }

      // Các lỗi khác (JSON sai, mạng, Supabase...) chỉ in ra, không làm crash app
      consecutiveFailures++;
      console.error(
        `❌ Lỗi ở batch (lần lỗi liên tiếp: ${consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES}):`,
        err instanceof Error ? err.message : err
      );
    }

    if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
      console.error('🛑 Lỗi liên tiếp quá nhiều lần, dừng script để kiểm tra lại.');
      break;
    }

    await sleep(DELAY_BETWEEN_BATCHES_MS);
  }

  console.log(`📊 Tổng số dòng đã cập nhật trong lần chạy này: ${totalUpdated}`);
}

main().catch((err) => {
  console.error('💥 Lỗi không mong muốn:', err);
  process.exit(1);
});