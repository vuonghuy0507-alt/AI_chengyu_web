import { google } from '@ai-sdk/google';
import { streamText } from 'ai';
import { createClient } from '@/lib/supabase/server';

export const maxDuration = 30;

interface Idiom {
  word: string;
  pinyin: string;
  explanation: string;
  story_vi: string | null;
  example_vi: string | null;
}

export async function POST(req: Request) {
  try {
    // 1. NHẬN idiomId TỪ REQUEST
    const { messages, idiomId } = await req.json(); 
    const supabase = await createClient();
    
    const lastMessage = messages[messages.length - 1];
    const userQuery = lastMessage.content;

    let idioms = null;

    // 2. NẾU CÓ idiomId -> LẤY CHÍNH XÁC THÀNH NGỮ ĐÓ
    if (idiomId) {
      const { data, error } = await supabase
        .from('idioms')
        .select('word, pinyin, explanation, story_vi, example_vi')
        .eq('id', idiomId) // Tìm theo ID
        .single();
      
      if (error) console.error("Lỗi lấy idiom theo ID:", error);
      if (data) idioms = [data]; // Đưa vào mảng để đồng bộ logic bên dưới
    } 
    // 3. NẾU KHÔNG CÓ idiomId -> TÌM KIẾM THEO CÂU HỎI (như cũ)
    else {
      const { data, error } = await supabase
        .from('idioms')
        .select('word, pinyin, explanation, story_vi, example_vi')
        .or(`word.ilike.%${userQuery}%,pinyin.ilike.%${userQuery}%`)
        .limit(3); 
      
      if (error) console.error("Lỗi query Supabase:", error);
      idioms = data;
    }

    // 4. Tạo ngữ cảnh
    let context = "Không tìm thấy thành ngữ nào liên quan trong cơ sở dữ liệu.";
    if (idioms && idioms.length > 0) {
      context = (idioms as Idiom[]).map((item) => 
        `- Thành ngữ: ${item.word} (Pinyin: ${item.pinyin}). Giải thích: ${item.explanation}.\n  Câu chuyện: ${item.story_vi || 'Không có'}.\n  Ví dụ: ${item.example_vi || 'Không có'}`
      ).join('\n');
    }

    // 5. Gọi Gemini (giữ nguyên prompt của bạn)
    const result = await streamText({
      model: google('gemini-1.5-flash'), 
      system: `Bạn là một Chuyên gia Hán ngữ học... (giữ nguyên đoạn prompt dài của bạn) ...${context}...`,
      messages,
    });

    return result.toTextStreamResponse();

  } catch (error) {
    console.error("Lỗi API Chat:", error);
    return new Response(JSON.stringify({ error: "Đã có lỗi xảy ra." }), { status: 500 });
  }
}
