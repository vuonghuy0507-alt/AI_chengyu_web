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
              example_hanzi: { type: Type.STRING },
              example_vi: { type: Type.STRING },
            },
            required: ['example_hanzi', 'example_vi'],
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
  console.log('🚀 Bắt đầu sửa example_hanzi + example_vi bị lỗi...');

  let totalFixed = 0;
  let offset = 0;
  const limit = 50;

  while (true) {
    const { data, error } = await supabase
      .from('idioms')
      .select('id, hanzi, meaning_vi, example_hanzi')
      .not('example_hanzi', 'is', null)
      .range(offset, offset + limit - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    for (const row of data) {
      const hasLatin = /[a-zA-Z]/.test(row.example_hanzi);
      const hasViet = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/.test(row.example_hanzi);

      if (!hasLatin && !hasViet) continue;

      console.log(`🔧 Đang sửa: ${row.hanzi}`);

      const prompt = `Bạn là chuyên gia từ điển tiếng Trung. Thành ngữ "${row.hanzi}" (nghĩa tiếng Việt: "${row.meaning_vi}") có câu ví dụ bị lỗi (lẫn tiếng Anh hoặc tiếng Việt). Dưới đây là câu ví dụ lỗi:
"${row.example_hanzi}"

Hãy viết lại 3 câu ví dụ tiếng Trung tương ứng với 3 phong cách sau:
- Câu 1: Phong cách Văn viết (trang trọng, nghị luận, báo chí; độ dài 20-25 chữ Hán).
- Câu 2: Phong cách Trung tính (giao tiếp công việc, đời sống thường ngày).
- Câu 3: Phong cách Khẩu ngữ (suồng sã, thân mật, giống như nói chuyện phiếm với bạn bè).

Sau đó, DỊCH 3 CÂU VỪA VIẾT SANG TIẾNG VIỆT tự nhiên, chính xác.

Trả về JSON object gồm:
- example_hanzi: chuỗi 3 câu tiếng Trung ngăn cách bằng dấu "|", 100% tiếng Trung, KHÔNG lẫn tiếng Anh/Việt.
- example_vi: chuỗi 3 câu tiếng Việt tương ứng ngăn cách bằng dấu "|".
Không giải thích, không bọc markdown.`;

      try {
        const raw = await callGemini(prompt);
        const result = JSON.parse(raw);

        const hanziClean = result.example_hanzi && !/[a-zA-Z]/.test(result.example_hanzi) && !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/.test(result.example_hanzi);
        const viClean = result.example_vi && !/[\u4e00-\u9fff]/.test(result.example_vi);

        if (hanziClean && viClean) {
          const { error: updateErr } = await supabase
            .from('idioms')
            .update({
              example_hanzi: result.example_hanzi,
              example_vi: result.example_vi,
            })
            .eq('id', row.id);

          if (updateErr) console.error(`❌ Lỗi update ${row.hanzi}: ${updateErr.message}`);
          else {
            totalFixed++;
            console.log(`   ✅ Đã sửa cả 2 cột (tổng: ${totalFixed})`);
          }
        } else {
          console.warn(`   ⚠️ AI trả về vẫn còn lỗi, bỏ qua: ${row.hanzi}`);
        }
      } catch (err) {
        console.error(`   ❌ Lỗi parse JSON: ${err}`);
      }

      await new Promise((r) => setTimeout(r, 2000));
    }

    offset += limit;
  }

  console.log(`\n🎉 Hoàn tất! Đã sửa ${totalFixed} câu.`);
}

main().catch(console.error);