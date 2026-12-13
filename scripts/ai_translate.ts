// scripts/ai_translate.ts
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';

// ======================= CẤU HÌNH =======================
const BATCH_SIZE = 10;               // Số thành ngữ xử lý mỗi lượt
const MODEL_NAME = 'gemini-3.5-flash-lite';
const DELAY_BETWEEN_BATCHES_MS = 1500; // Nghỉ giữa các lượt để tránh bị rate limit
const MAX_CONSECUTIVE_FAILURES = 5;  // Dừng nếu lỗi liên tiếp quá số lần này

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

// ======================= KHỞI TẠO CLIENT =======================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !GEMINI_API_KEY) {
  console.error(
    '❌ Thiếu biến môi trường. Cần có: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY'
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// ======================= HÀM TIỆN ÍCH =======================
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Xây dựng prompt gửi cho AI, nội suy dữ liệu của batch hiện tại.
 */
function buildPrompt(records: IdiomRecord[]): string {
  return `Bạn là một chuyên gia từ điển tiếng Trung. Dưới đây là danh sách các thành ngữ kèm nghĩa tiếng Trung. 
Hãy dịch nghĩa sang tiếng Việt tự nhiên (cột meaning_vi), tạo 3 câu ví dụ tiếng Trung (cột example_hanzi, ngăn cách bằng dấu |) và dịch 3 câu đó sang tiếng Việt (cột example_vi, ngăn cách bằng dấu |). 
Trả về ĐÚNG định dạng JSON là một mảng các object có key: id, meaning_vi, example_hanzi, example_vi. Không giải thích gì thêm, không bọc trong markdown \`\`\`json.

--- MẪU THAM KHẢO (Hãy bắt chước y hệt phong cách dịch và cách tạo ví dụ này) ---
Đầu vào mẫu: {"id": "1", "hanzi": "画蛇添足", "meaning_cn": "比喻做多余的事"}
Đầu ra mẫu: {"id": "1", "meaning_vi": "Vẽ rắn thêm chân, chỉ việc làm thừa thãi khiến hỏng cả việc.", "example_hanzi": "这篇文章已经够好了，你再加一段就是画蛇添足。 | 他做事总是画蛇添足，反而把简单的事情搞复杂了。 | 你的建议真是画蛇添足，我们根本不需要。", "example_vi": "Bài văn này đã đủ hay rồi, mày thêm một đoạn nữa chính là vẽ rắn thêm chân. | Anh ấy làm việc luôn vẽ rắn thêm chân, ngược lại biến việc đơn giản thành phức tạp. | Lời đề nghị của bạn thật sự là vẽ rắn thêm chân, chúng tôi hoàn toàn không cần."}
-----------------------------------------------------------------------------------------

Dữ liệu đầu vào cần xử lý:
${JSON.stringify(records.map((r) => ({ id: r.id, hanzi: r.hanzi, meaning_cn: r.meaning_cn })))}`;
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
  // 1. Lấy 10 dòng chưa có nghĩa tiếng Việt
  const { data, error } = await supabase
    .from('idioms')
    .select('id, hanzi, meaning_cn')
    .is('meaning_vi', null)
    .limit(BATCH_SIZE);

  if (error) {
    throw new Error(`Lỗi khi lấy dữ liệu từ Supabase: ${error.message}`);
  }

  const records = (data ?? []) as IdiomRecord[];
  if (records.length === 0) return -1; // Hết dữ liệu

  console.log(`📥 Lấy được ${records.length} thành ngữ. Đang gọi AI...`);

  // 2. Gọi Gemini
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: buildPrompt(records),
    config: { responseMimeType: 'application/json' }, // Ép AI trả về JSON
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('AI không trả về nội dung nào.');
  }

  // 3. Parse JSON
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
        meaning_vi: item.meaning_vi,
        example_hanzi: item.example_hanzi,
        example_vi: item.example_vi,
      })
      .eq('id', item.id);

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
      // Nếu batch chạy xong mà không cập nhật được dòng nào thì tính là thất bại
      // (tránh lặp vô hạn trên cùng một batch)
      consecutiveFailures = updated === 0 ? consecutiveFailures + 1 : 0;
    } catch (err) {
      // Bắt mọi lỗi (JSON sai, API lỗi, mạng lỗi...) để app không bị crash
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

    // Nghỉ một chút giữa các lượt để tránh rate limit
    await sleep(DELAY_BETWEEN_BATCHES_MS);
  }

  console.log(`📊 Tổng số dòng đã cập nhật trong lần chạy này: ${totalUpdated}`);
}

main().catch((err) => {
  console.error('💥 Lỗi không mong muốn:', err);
  process.exit(1);
});