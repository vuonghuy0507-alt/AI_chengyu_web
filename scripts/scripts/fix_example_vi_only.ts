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
const BATCH_SIZE = 10;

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
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                example_vi: { type: Type.STRING },
              },
              required: ['id', 'example_vi'],
            },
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
  console.log('🚀 Bắt đầu sửa example_vi bị lẫn chữ Hán (lọc thủ công, 10 câu/lần)...');

  let totalFixed = 0;
  let totalScanned = 0;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from('idioms')
      .select('id, hanzi, example_hanzi, example_vi')
      .not('example_vi', 'is', null)
      .range(offset, offset + BATCH_SIZE - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    totalScanned += data.length;

    // Lọc thủ công những câu có chữ Hán trong example_vi
    const badRows = data.filter((row) => /[\u4e00-\u9fff]/.test(row.example_vi));

    if (badRows.length === 0) {
      offset += BATCH_SIZE;
      continue;
    }

    console.log(`📦 Batch ${Math.floor(offset / BATCH_SIZE) + 1}: ${badRows.length}/${data.length} câu lỗi...`);

    const prompt = `Bạn là chuyên gia từ điển tiếng Trung. Dưới đây là danh sách các thành ngữ có câu dịch tiếng Việt bị lỗi (lẫn chữ Hán).
Với mỗi thành ngữ, hãy dịch lại 3 câu ví dụ tiếng Trung sang tiếng Việt tự nhiên, chính xác.
Yêu cầu:
- 100% tiếng Việt, KHÔNG lẫn bất kỳ chữ Hán nào.
- Ngăn cách 3 câu bằng dấu "|".
- Trả về JSON mảng các object gồm: id, example_vi. Không giải thích, không bọc markdown.

Dữ liệu đầu vào:
${JSON.stringify(badRows.map((r) => ({ id: r.id, hanzi: r.hanzi, example_hanzi: r.example_hanzi, example_vi: r.example_vi })))}`;

    try {
      const raw = await callGemini(prompt);
      const results = JSON.parse(raw);

      if (Array.isArray(results)) {
        let batchFixed = 0;
        const fixedHanziList: string[] = [];

        for (const item of results) {
          if (item.example_vi && !/[\u4e00-\u9fff]/.test(item.example_vi)) {
            const { error: updateErr } = await supabase
              .from('idioms')
              .update({ example_vi: item.example_vi })
              .eq('id', item.id);

            if (!updateErr) {
              totalFixed++;
              batchFixed++;
              const row = badRows.find((r) => r.id === item.id);
              if (row) fixedHanziList.push(row.hanzi);
            } else {
              console.error(`❌ Lỗi update ${item.id}: ${updateErr.message}`);
            }
          }
        }

        console.log(`   ✅ Batch đã sửa: ${batchFixed}/${badRows.length}`);
        console.log(`   📋 Các câu đã sửa: ${fixedHanziList.join(', ')}`);
        console.log(`   📊 Tổng đã sửa: ${totalFixed} | Đã quét: ${totalScanned}`);
      }
    } catch (err) {
      console.error(`   ❌ Lỗi: ${err}`);
    }

    offset += BATCH_SIZE;
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log(`\n🎉 Hoàn tất! Đã quét ${totalScanned} câu, sửa thành công ${totalFixed} câu.`);
}

main().catch(console.error);