// scripts/ai_phase2.ts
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
  pinyin: string;
  meaning_vi: string;
}

interface AiResult {
  id: string | number;
  char_breakdown: string | null;
  synonyms: string | null;
  antonyms: string | null;
  confusables: string | null;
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

let currentIndex = 0;                          // Key đang dùng
let lastId: string | number | null = null;     // id cuối đã lấy, để không lặp lại trong cùng lượt chạy

console.log(`🔑 Đã nạp ${keyPool.length} API key. Model: ${MODEL_NAME}`);

// ======================= HÀM TIỆN ÍCH =======================
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Trả về 429, 503 hoặc null nếu là lỗi khác */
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

/** Xây dựng prompt gửi cho AI */
function buildPrompt(records: IdiomRecord[]): string {
  return `Bạn là một chuyên gia từ điển tiếng Trung. Dưới đây là danh sách các thành ngữ kèm nghĩa tiếng Việt. Hãy tạo các thông tin bổ sung theo đúng định dạng JSON.

Yêu cầu cho từng cột:
1. \`char_breakdown\`: Giải thích nghĩa của từng chữ/cụm từ trong thành ngữ.
   - Định dạng BẮT BUỘC: \`chữ: nghĩa | chữ: nghĩa\` (dùng dấu hai chấm, KHÔNG dùng ngoặc đơn).
   - Nếu một chữ Hán xuất hiện lặp lại trong cùng thành ngữ (ví dụ 忽高忽低 có 2 chữ 忽), CHỈ giải thích một lần duy nhất, không lặp lại.
   - Nếu là từ láy thuần túy (như 断断续续, 方方面面), để trống (null).
2. \`synonyms\`: Các thành ngữ gần nghĩa. Linh hoạt từ 0 đến 5 cái tùy theo mức độ phong phú của thành ngữ gốc. Ngăn cách bằng dấu phẩy. Nếu không có, để trống (null).
3. \`antonyms\`: Các thành ngữ đối nghĩa. Linh hoạt từ 0 đến 5 cái tùy theo mức độ phong phú. Ngăn cách bằng dấu phẩy. Nếu không có, để trống (null).
4. \`confusables\`: Các thành ngữ dễ nhầm lẫn về chữ viết hoặc nghĩa, kèm lý do ngắn gọn. Linh hoạt từ 0 đến 5 cái. Nếu không có, để trống (null).

Trả về ĐÚNG định dạng JSON là một mảng các object có key: \`id\`, \`char_breakdown\`, \`synonyms\`, \`antonyms\`, \`confusables\`. Không giải thích gì thêm, không bọc trong markdown.

--- MẪU THAM KHẢO (Hãy bắt chước y hệt phong cách này) ---
Đầu vào mẫu:
[{"id": "1", "hanzi": "画蛇添足", "pinyin": "huà shé tiān zú", "meaning_vi": "Vẽ rắn thêm chân, chỉ việc làm thừa thãi khiến hỏng cả việc."}]

Đầu ra mẫu:
[{"id": "1", "char_breakdown": "画: vẽ | 蛇: con rắn | 添: thêm vào | 足: chân", "synonyms": "多此一举,弄巧成拙", "antonyms": "恰到好处,画龙点睛", "confusables": "画蛇添足 - dễ nhầm với 多此一举 (多此一举 chỉ hành động thừa thãi, không nhấn mạnh việc làm hỏng việc)"}]
-----------------------------------------------------------------------------------------

Dữ liệu đầu vào cần xử lý:
${JSON.stringify(records.map((r) => ({ id: r.id, hanzi: r.hanzi, pinyin: r.pinyin, meaning_vi: r.meaning_vi })))}`;
}

/** Gọi Gemini với cơ chế xoay vòng key */
async function generateWithKeyRotation(prompt: string): Promise<string> {
  const total = keyPool.length;

  for (let attempt = 0; attempt < total; attempt++) {
    const { keyNumber, client } = keyPool[currentIndex];
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      const text = response.text;
      if (!text) throw new Error('AI không trả về nội dung nào.');
      return text;
    } catch (err) {
      const status = getRotatableStatus(err);
      if (status === null) throw err;

      const nextIndex = (currentIndex + 1) % total;
      const reason =
        status === 429
          ? 'Hết hạn mức gọi API trong ngày'
          : 'Máy chủ Google đang quá tải/Nghẽn mạng';

      if (attempt < total - 1) {
        console.warn(`⚠️ Key #${keyNumber} báo lỗi ${status} (${reason}). Đang chuyển sang Key #${keyPool[nextIndex].keyNumber}...`);
      } else {
        console.warn(`⚠️ Key #${keyNumber} báo lỗi ${status} (${reason}).`);
      }
      currentIndex = nextIndex;
    }
  }

  throw new AllKeysExhaustedError(`🛑 Đã thử toàn bộ ${total} key nhưng đều thất bại. Dừng script.`);
}

/** Parse và kiểm tra JSON do AI trả về */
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

  const fields = ['char_breakdown', 'synonyms', 'antonyms', 'confusables'] as const;
  const results: AiResult[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === 'object' &&
      'id' in item &&
      fields.every((f) => item[f] === null || typeof item[f] === 'string')
    ) {
      results.push(item as AiResult);
    } else {
      console.warn('⚠️ Bỏ qua phần tử sai cấu trúc:', JSON.stringify(item));
    }
  }
  return results;
}

/** Đổi chuỗi rỗng hoặc chữ "null" thành null */
function toNullable(value: string | null): string | null {
  const text = value?.trim();
  return text && text.toLowerCase() !== 'null' ? text : null;
}

// ======================= XỬ LÝ MỘT BATCH =======================
/** @returns số dòng cập nhật thành công, hoặc -1 nếu không còn dữ liệu */
async function processBatch(): Promise<number> {
  // 1. Lấy 10 dòng đã có nghĩa tiếng Việt nhưng chưa có chiết tự
  let query = supabase
    .from('idioms')
    .select('id, hanzi, pinyin, meaning_vi')
    .not('meaning_vi', 'is', null)
    .is('char_breakdown', null)
    .order('id', { ascending: true })
    .limit(BATCH_SIZE);

  if (lastId !== null) query = query.gt('id', lastId);

  const { data, error } = await query;
  if (error) throw new Error(`Lỗi khi lấy dữ liệu từ Supabase: ${error.message}`);

  const records = (data ?? []) as IdiomRecord[];
  if (records.length === 0) return -1;
  lastId = records[records.length - 1].id;

  console.log(`📥 Lấy được ${records.length} thành ngữ. Đang gọi AI (Key #${keyPool[currentIndex].keyNumber})...`);

  // 2. Gọi AI và parse JSON
  const results = parseAiResponse(await generateWithKeyRotation(buildPrompt(records)));
  const validIds = new Set(records.map((r) => String(r.id)));

  // 3. Cập nhật từng dòng theo id
  let successCount = 0;
  for (const item of results) {
    if (!validIds.has(String(item.id))) {
      console.warn(`⚠️ id ${item.id} không thuộc batch hiện tại, bỏ qua.`);
      continue;
    }

    const { data: updatedRows, error: updateError } = await supabase
      .from('idioms')
      .update({
        // Từ láy lưu '' để lần sau không bị lấy lại
        char_breakdown: toNullable(item.char_breakdown) ?? '',
        synonyms: toNullable(item.synonyms),
        antonyms: toNullable(item.antonyms),
        confusables: toNullable(item.confusables),
      })
      .eq('id', item.id)
      .is('char_breakdown', null) // Không ghi đè dòng đã làm tay
      .select('id');

    if (updateError) {
      console.error(`❌ Lỗi cập nhật id ${item.id}: ${updateError.message}`);
    } else {
      successCount += updatedRows?.length ?? 0;
    }
  }

  console.log(`✅ Cập nhật thành công ${successCount}/${records.length} dòng.`);
  return successCount;
}

// ======================= HÀM CHÍNH =======================
async function main() {
  console.log('🚀 Bắt đầu bổ sung chiết tự, từ gần/trái nghĩa bằng AI...');

  let totalUpdated = 0;
  let consecutiveFailures = 0;

  while (true) {
    try {
      const updated = await processBatch();

      if (updated === -1) {
        console.log('🎉 Đã duyệt hết danh sách. Nếu có lô bị lỗi, chạy lại script để làm bù.');
        break;
      }

      totalUpdated += updated;
      consecutiveFailures = updated === 0 ? consecutiveFailures + 1 : 0;
    } catch (err) {
      if (err instanceof AllKeysExhaustedError) {
        console.error(err.message);
        break;
      }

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