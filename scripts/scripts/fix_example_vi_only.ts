import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI, Type } from '@google/genai';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const API_KEYS = Array.from({ length: 10 }, (_, i) =>
  process.env[`GEMINI_API_KEY_${i + 1}`]?.trim()
).filter(Boolean) as string[];

if (API_KEYS.length === 0) {
  console.error('❌ Không tìm thấy key nào');
  process.exit(1);
}

let keyIndex = 0;

async function callGemini(prompt: string): Promise<string> {
  for (let i = 0; i < API_KEYS.length; i++) {
    try {
      const ai = new GoogleGenAI({ apiKey: API_KEYS[keyIndex] });
      const res = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              example_vi: { type: Type.STRING },
            },
            required: ['example_vi'],
          },
        },
      });
      return res.text ?? '';
    } catch (error: any) {
      if (error?.status === 429 || error?.status === 503) {
        console.warn(`⚠️ Key ${keyIndex + 1} lỗi ${error.status}, đổi key...`);
        keyIndex = (keyIndex + 1) % API_KEYS.length;
        continue;
      }
      throw error;
    }
  }
  throw new Error('Hết key');
}

async function main() {
  console.log('🚀 Bắt đầu sửa example_vi bị lẫn chữ Hán...');

  let totalFixed = 0;
  let offset = 0;
  const limit = 50;

  while (true) {
    const { data, error } = await supabase
      .from('idioms')
      .select('id, hanzi, example_hanzi, example_vi')
      .not('example_vi', 'is', null)
      .range(offset, offset + limit - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    for (const row of data) {
      if (!/[\u4e00-\u9fff]/.test(row.example_vi)) continue;

      console.log(`🔧 Đang sửa: ${row.hanzi}`);

      const prompt = `Bạn là chuyên gia từ điển tiếng Trung. Thành ngữ "${row.hanzi}" có câu ví dụ tiếng Trung sau:
"${row.example_hanzi}"

Câu dịch tiếng Việt hiện tại bị lỗi (lẫn chữ Hán):
"${row.example_vi}"

Hãy dịch lại 3 câu ví dụ tiếng Trung trên sang tiếng Việt tự nhiên, chính xác.
Yêu cầu:
- 100% tiếng Việt, KHÔNG lẫn bất kỳ chữ Hán nào.
- Ngăn cách 3 câu bằng dấu "|".
- Chỉ trả về JSON object có key "example_vi".`;

      try {
        const raw = await callGemini(prompt);
        const result = JSON.parse(raw);

        if (result.example_vi && !/[\u4e00-\u9fff]/.test(result.example_vi)) {
          const { error: updateErr } = await supabase
            .from('idioms')
            .update({ example_vi: result.example_vi })
            .eq('id', row.id);

          if (updateErr) console.error(`❌ Lỗi update ${row.hanzi}: ${updateErr.message}`);
          else {
            totalFixed++;
            console.log(`   ✅ Đã sửa (tổng: ${totalFixed})`);
          }
        } else {
          console.warn(`   ⚠️ AI trả về vẫn còn chữ Hán, bỏ qua: ${row.hanzi}`);
        }
      } catch (err) {
        console.error(`   ❌ Lỗi parse JSON: ${err}`);
      }

      await new Promise((r) => setTimeout(r, 2000));
    }

    offset += limit;
  }

  console.log(`\n🎉 Hoàn tất! Đã sửa ${totalFixed} câu example_vi.`);
}

main().catch(console.error);