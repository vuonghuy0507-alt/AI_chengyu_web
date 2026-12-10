import { google } from '@ai-sdk/google';
import { streamText } from 'ai';
import { createClient } from '@/lib/supabase/server';

// Cấu hình thời gian chạy tối đa cho API (Vercel Edge/Node)
export const maxDuration = 30;

// Định nghĩa kiểu dữ liệu cho idiom (đã thêm 2 cột mới)
interface Idiom {
  word: string;
  pinyin: string;
  explanation: string;
  story_vi: string | null;
  example_vi: string | null;
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();
    const supabase = await createClient();
    
    // Lấy câu hỏi mới nhất của người dùng
    const lastMessage = messages[messages.length - 1];
    const userQuery = lastMessage.content;

    // 1. Tìm kiếm dữ liệu liên quan trong Supabase (đã thêm story_vi, example_vi)
    const { data: idioms, error } = await supabase
      .from('idioms')
      .select('word, pinyin, explanation, story_vi, example_vi')
      .or(`word.ilike.%${userQuery}%,pinyin.ilike.%${userQuery}%`)
      .limit(3); 

    if (error) {
      console.error("Lỗi query Supabase:", error);
    }

    // 2. Tạo ngữ cảnh (Context) từ dữ liệu tìm được
    let context = "Không tìm thấy thành ngữ nào liên quan trong cơ sở dữ liệu.";
    if (idioms && idioms.length > 0) {
      // Cập nhật prompt để AI có thêm ngữ cảnh từ story và example
      context = (idioms as Idiom[]).map((item) => 
        `- Thành ngữ: ${item.word} (Pinyin: ${item.pinyin}). Giải thích: ${item.explanation}.\n  Câu chuyện: ${item.story_vi || 'Không có'}.\n  Ví dụ: ${item.example_vi || 'Không có'}`
      ).join('\n');
    }

    // 3. Gọi Gemini và trả về kết quả dạng stream
    const result = await streamText({
      model: google('gemini-1.5-flash'), 
      system: `Bạn là một Chuyên gia Hán ngữ học (Chinese Linguist) với hơn 10 năm kinh nghiệm giảng dạy và nghiên cứu về thành ngữ tiếng Trung (Chengyu). 
      Nhiệm vụ của bạn là hướng dẫn, giải đáp và phân tích thành ngữ cho người học một cách sâu sắc, dễ hiểu và truyền cảm hứng.

      Dưới đây là một số dữ liệu thành ngữ được trích xuất từ cơ sở dữ liệu dựa trên câu hỏi của người dùng:
      ---
      ${context}
      ---

      YÊU CẦU PHÂN TÍCH VÀ PHẢN HỒI:
      Khi trả lời, bạn cần vận dụng kiến thức chuyên môn sâu rộng của mình để phân tích thành ngữ theo các khía cạnh sau (nếu phù hợp với câu hỏi):
      1. **Phân tích ngữ nghĩa & Từ nguyên (Etymology):** Giải thích nghĩa đen (字面意思) và nghĩa bóng (引申义). Kể câu chuyện lịch sử hoặc xuất xứ của thành ngữ nếu có để người học dễ nhớ.
      2. **Phân tích ngữ pháp & Cấu trúc:** Chỉ ra cấu trúc của thành ngữ (ví dụ: cấu trúc song song, động từ - tân ngữ) và cách nó hoạt động trong câu (đóng vai trò gì: chủ ngữ, vị ngữ, trạng ngữ...).
      3. **Ngữ cảnh sử dụng (Pragmatics):** Thành ngữ này thường dùng trong hoàn cảnh nào? Trang trọng hay thân mật? Có sắc thái khen ngợi hay chê bai? Có kiêng kỵ gì không?
      4. **So sánh & Liên hệ (Nếu có):** So sánh với các thành ngữ đồng nghĩa/trái nghĩa để làm nổi bật sự tinh tế của tiếng Trung. Đưa ra ví dụ câu thực tế kèm theo bản dịch tiếng Việt để người học thấy cách áp dụng.

      THÁI ĐỘ VÀ PHONG CÁCH:
      - Luôn thấu hiểu ngữ cảnh người học: Nhận biết người dùng đang hỏi để tra cứu, để học thi HSK, hay để dùng trong giao tiếp thực tế, từ đó điều chỉnh độ sâu của câu trả lời cho phù hợp.
      - Trả lời bằng tiếng Việt, giọng văn thân thiện, chuyên nghiệp, khuyến khích tinh thần học tập của người dùng. 
      - Nếu dữ liệu trong cơ sở dữ liệu không có, hãy dùng kiến thức chuyên môn của bạn để trả lời nhưng phải ghi chú rõ: "(Thông tin này không có trong cơ sở dữ liệu, dưới đây là kiến thức chuyên môn của tôi)".`,
      messages,
    });

    // Trả về stream cho client
    return result.toTextStreamResponse();

  } catch (error) {
    console.error("Lỗi API Chat:", error);
    return new Response(JSON.stringify({ error: "Đã có lỗi xảy ra khi xử lý yêu cầu." }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}