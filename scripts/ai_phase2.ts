// scripts/ai_phase2.ts
// Phase 2: bổ sung chiết tự, từ gần nghĩa, trái nghĩa và dễ nhầm cho bảng idioms
import 'dotenv/config';
import { ApiError, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

// ===== Cấu hình =====
const MODEL = 'gemini-3.5-flash-lite';
const BATCH_SIZE = 10;
const DELAY_MS = 2000;

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

// Đọc GEMINI_API_KEY_1 đến GEMINI_API_KEY_10, bỏ qua biến bị trống
const API_KEYS = Array.from({ length: 10 }, (_, i) => ({
  name: `GEMINI_API_KEY_${i + 1}`,
  value: process.env[`GEMINI_API_KEY_${i + 1}`]?.trim() ?? '',
})).filter((k) => k.value !== '');

if (API_KEYS.length === 0) {
  console.error('❌ Không tìm thấy GEMINI_API_KEY_1 đến GEMINI_API_KEY_10.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// ===== Kiểu dữ liệu =====
interface IdiomRecord {
  id: string | number;
  hanzi: string;
  pinyin: string;
  meaning_vi: string;
}

interface Enrichment {
  id: string;
  char_breakdown: string | null;
  synonyms: string | null;
  antonyms: string | null;
  confusables: string | null;
}

const FIELDS = ['char_breakdown', 'synonyms', 'antonyms', 'confusables'] as const;

// Ép model trả về đúng cấu trúc JSON
const RESPONSE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING },
      char_breakdown: { type: Type.STRING, nullable: true },
      synonyms: { type: Type.STRING, nullable: true },
      antonyms: { type: Type.STRING, nullable: true },
      confusables: { type: Type.STRING, nullable: true },
    },
    required: ['id', ...FIELDS],
  },
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ===== Prompt =====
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

// ===== Gọi AI, xoay vòng key khi gặp 429/503 =====
let keyIndex = 0; // Giữ nguyên key đang chạy tốt giữa các lô

async function callGemini(prompt: string): Promise<string> {
  // Mỗi request thử tối đa một vòng qua tất cả key
  for (let attempt = 0; attempt < API_KEYS.length; attempt++) {
    const key = API_KEYS[keyIndex];
    try {
      const ai = new GoogleGenAI({ apiKey: key.value });
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return response.text ?? '';
    } catch (error) {
      if (error instanceof ApiError && (error.status === 429 || error.status === 503)) {
        console.warn(`⚠️  ${key.name} lỗi ${error.status}, chuyển sang key tiếp theo...`);
        keyIndex = (keyIndex + 1) % API_KEYS.length;
        await sleep(DELAY_MS);
        continue;
      }
      throw error;
    }
  }
  throw new Error(
    `TẤT CẢ ${API_KEYS.length} API KEY đều lỗi 429/503. Dừng script, hãy chạy lại sau.`,
  );
}

// ===== Parse và kiểm tra JSON =====
function parseResponse(text: string): Enrichment[] | null {
  try {
    const data: unknown = JSON.parse(text);
    if (!Array.isArray(data)) return null;

    const valid = data.every(
      (item) =>
        item !== null &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        FIELDS.every((f) => item[f] === null || typeof item[f] === 'string'),
    );
    return valid ? (data as Enrichment[]) : null;
  } catch {
    return null;
  }
}

// Chuẩn hóa chuỗi rỗng hoặc chữ "null" thành null
function clean(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.toLowerCase() !== 'null' ? trimmed : null;
}

// ===== Cập nhật Supabase theo id =====
async function saveBatch(records: IdiomRecord[], results: Enrichment[]): Promise<number> {
  const resultById = new Map(results.map((r) => [r.id, r]));
  let saved = 0;

  // Duyệt theo dữ liệu gốc để không bao giờ cập nhật nhầm id do AI tự bịa
  for (const record of records) {
    const result = resultById.get(String(record.id));
    if (!result) {
      console.warn(`   ⚠️  AI bỏ sót id=${record.id} (${record.hanzi})`);
      continue;
    }

    const { error } = await supabase
      .from('idioms')
      .update({
        // Lưu '' thay vì null để đánh dấu đã xử lý (từ láy không có chiết tự)
        char_breakdown: clean(result.char_breakdown) ?? '',
        synonyms: clean(result.synonyms),
        antonyms: clean(result.antonyms),
        confusables: clean(result.confusables),
      })
      .eq('id', record.id);

    if (error) console.error(`   ❌ Lỗi cập nhật id=${record.id}: ${error.message}`);
    else saved++;
  }
  return saved;
}

// ===== Vòng lặp chính =====
async function main() {
  console.log(`🚀 Bắt đầu Phase 2 với ${API_KEYS.length}/10 key, model ${MODEL}`);

  // Con trỏ id: mỗi dòng chỉ xử lý một lần trong một lượt chạy, tránh lặp vô hạn
  let lastId: string | number | null = null;
  let batch = 0;
  let total = 0;

  while (true) {
    let query = supabase
      .from('idioms')
      .select('id, hanzi, pinyin, meaning_vi')
      .not('meaning_vi', 'is', null)
      .is('char_breakdown', null)
      .order('id', { ascending: true })
      .limit(BATCH_SIZE);

    if (lastId !== null) query = query.gt('id', lastId);

    const { data, error } = await query;
    if (error) throw new Error(`Lỗi đọc Supabase: ${error.message}`);

    const records = (data ?? []) as IdiomRecord[];
    if (records.length === 0) break;

    lastId = records[records.length - 1].id;
    batch++;
    console.log(`\n📦 Lô ${batch}: đang xử lý ${records.length} thành ngữ...`);

    try {
      const results = parseResponse(await callGemini(buildPrompt(records)));
      if (!results) {
        console.warn('   ⚠️  JSON không hợp lệ, bỏ qua lô này (sẽ thử lại ở lần chạy sau).');
      } else {
        const saved = await saveBatch(records, results);
        total += saved;
        console.log(`   ✅ Đã lưu ${saved}/${records.length} (tổng: ${total})`);
      }
    } catch (error) {
      // Hết key hoặc lỗi cấu hình (sai key, sai model...) thì dừng hẳn
      const isServerError = error instanceof ApiError && error.status >= 500;
      if (!isServerError) throw error;
      console.warn(`   ⚠️  Lỗi server ${error.status}, bỏ qua lô này.`);
    }

    await sleep(DELAY_MS);
  }

  console.log(`\n🎉 Hoàn tất lượt chạy. Đã cập nhật ${total} thành ngữ.`);
}

main().catch((error) => {
  console.error(`\n🛑 Script dừng (đang dùng ${API_KEYS[keyIndex].name}):`);
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});