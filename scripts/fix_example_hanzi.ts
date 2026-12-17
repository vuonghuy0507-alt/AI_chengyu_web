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
                example_hanzi: { type: Type.STRING },
                example_vi: { type: Type.STRING },
              },
              required: ['id', 'example_hanzi', 'example_vi'],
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
  console.log('🚀 Bắt đầu sửa example_hanzi + example_vi (lọc thẳng câu lỗi, 10 câu/lần)...');

  let totalFixed = 0;
  let offset = 0;

  while (true) {
    // Lọc thẳng những câu có chữ Latin hoặc chữ Việt trong example_hanzi
    const { data, error } = await supabase
      .from('idioms')
      .select('id, hanzi, meaning_vi, example_hanzi')
      .not('example_hanzi', 'is', null)
      .or('example_hanzi~[a-zA-Z],example_hanzi~[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]')
      .range(offset, offset + BATCH_SIZE - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    console.log(`📦 Batch ${Math.floor(offset / BATCH_SIZE) + 1}: ${data.length} câu lỗi...`);

    const prompt = `Bạn là chuyên gia từ điển tiếng Trung. Dưới đây là danh sách các thành ngữ có câu ví dụ bị lỗi (lẫn tiếng Anh hoặc tiếng Việt).
Với mỗi thành ngữ, hãy viết lại 3 câu ví dụ tiếng Trung tương ứng với 3 phong cách sau:
- Câu 1: Phong cách Văn viết (trang trọng, nghị luận, báo chí; độ dài 20-25 chữ Hán).
- Câu 2: Phong cách Trung tính (giao tiếp công việc, đời sống thường ngày).
- Câu 3: Phong cách Khẩu ngữ (suồng sã, thân mật, giống như nói chuyện phiếm với bạn bè).

Sau đó, DỊCH 3 CÂU VỪA VIẾT SANG TIẾNG VIỆT tự nhiên, chính xác.

Yêu cầu:
- example_hanzi: 100% tiếng Trung, KHÔNG lẫn tiếng Anh/Việt. Ngăn cách 3 câu bằng dấu "|".
- example_vi: 100% tiếng Việt, KHÔNG lẫn chữ Hán. Ngăn cách 3 câu bằng dấu "|".

Trả về JSON mảng các object gồm: id, example_hanzi, example_vi. Không giải thích, không bọc markdown.

Dữ liệu đầu vào:
${JSON.stringify(data.map((r) => ({ id: r.id, hanzi: r.hanzi, meaning_vi: r.meaning_vi, example_hanzi: r.example_hanzi })))}`;

    try {
      const raw = await callGemini(prompt);
      const results = JSON.parse(raw);

      if (Array.isArray(results)) {
        let batchFixed = 0;
        const fixedHanziList: string[] = [];

        for (const item of results) {
          const hanziClean = item.example_hanzi && !/[a-zA-Z]/.test(item.example_hanzi) && !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/.test(item.example_hanzi);
          const viClean = item.example_vi && !/[\u4e00-\u9fff]/.test(item.example_vi);

          if (hanziClean && viClean) {
            const { error: updateErr } = await supabase
              .from('idioms')
              .update({
                example_hanzi: item.example_hanzi,
                example_vi: item.example_vi,
              })
              .eq('id', item.id);

            if (!updateErr) {
              totalFixed++;
              batchFixed++;
              const row = data.find((r) => r.id === item.id);
              if (row) fixedHanziList.push(row.hanzi);
            } else {
              console.error(`❌ Lỗi update ${item.id}: ${updateErr.message}`);
            }
          }
        }

        console.log(`   ✅ Batch đã sửa: ${batchFixed}/${data.length}`);
        console.log(`   📋 Các câu đã sửa: ${fixedHanziList.join(', ')}`);
        console.log(`   📊 Tổng đã sửa: ${totalFixed}`);
      }
    } catch (err) {
      console.error(`   ❌ Lỗi: ${err}`);
    }

    // Không tăng offset vì sau khi update, câu lỗi biến mất khỏi bộ lọc
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log(`\n🎉 Hoàn tất! Đã sửa ${totalFixed} câu.`);
}

main().catch(console.error);