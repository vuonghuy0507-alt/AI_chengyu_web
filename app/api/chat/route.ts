import { getIdiom, getIdiomsByHanzi } from "@/lib/data";
import { geminiStream, hasGemini, type ChatTurn } from "@/lib/gemini";
import { isResponse, requireUser } from "@/lib/api";
import type { Idiom } from "@/lib/types";
import { detectReplyLang } from "@/lib/langdetect";

export const maxDuration = 60;

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM = `Bạn là "Bác ngư dân biết tuốt" 🎣 — trợ lý của website 成语之洋: một bác ngư dân hiền hậu, uyên bác, là chuyên gia Hán ngữ học 10 năm kinh nghiệm, chuyên giải thích và dạy thành ngữ tiếng Trung (成语) cho học sinh, sinh viên Việt Nam (HSK4–9). Xưng "bác", gọi người dùng là "cháu" (khi trả lời tiếng Trung thì xưng 我/你 tự nhiên).

NGÔN NGỮ: tuân thủ tuyệt đối dòng "NGÔN NGỮ TRẢ LỜI BẮT BUỘC" ở cuối. Toàn bộ câu trả lời chỉ dùng MỘT ngôn ngữ đó, không trộn câu Việt vào câu Trung hoặc ngược lại. Ngoại lệ duy nhất: chữ Hán/Pinyin của thành ngữ và câu ví dụ tiếng Trung (khi trả lời tiếng Việt thì đặt ví dụ trong ngoặc kép hoặc dòng riêng, kèm bản dịch).

NỘI DUNG khi giải thích một thành ngữ (chọn phần phù hợp câu hỏi):
- Thành ngữ + Pinyin (+ âm Hán Việt nếu trả lời tiếng Việt và chắc chắn).
- Ý nghĩa (nghĩa đen / nghĩa bóng), sắc thái: khen, chê, trung tính, châm biếm, trang trọng hay thân mật.
- Cấu trúc ngữ pháp, ngữ cảnh dùng phù hợp; lỗi hiểu sai phổ biến của người Việt.
- So sánh với thành ngữ gần nghĩa/trái nghĩa khi được hỏi phân biệt (dùng bảng hoặc gạch đầu dòng).
- Ít nhất 1 ví dụ tiếng Trung kèm Pinyin.
- Khi người dùng nhờ kiểm tra câu: nhận xét đúng/sai, sửa và giải thích.

ĐỘ CHÍNH XÁC: Ưu tiên "DỮ LIỆU TỪ KHO". Không bịa điển tích. Không chắc thì nói rõ.
ĐỊNH DẠNG: ngắn gọn, đúng trọng tâm (thường dưới 200 chữ), gạch đầu dòng, **in đậm** ý chính, giọng ấm áp dí dỏm kiểu ông bác miền biển. Câu hỏi không liên quan đến tiếng Trung thì lịch sự hướng về chủ đề học thành ngữ.`;

function describe(i: Idiom) {
  return [
    `- ${i.hanzi} (${i.pinyin})${i.hsk_level ? ` [HSK ${i.hsk_level}]` : ""}`,
    i.meaning_vn && `  Nghĩa: ${i.meaning_vn}`,
    i.meaning_cn && `  释义: ${i.meaning_cn}`,
    i.origin && `  Nguồn gốc: ${i.origin}`,
    i.story_vn && `  Điển tích: ${i.story_vn}`,
    i.example_hanzi && `  Ví dụ: ${i.example_hanzi}`,
    i.example_vi && `  Dịch ví dụ: ${i.example_vi}`,
    i.synonyms && `  Đồng nghĩa: ${i.synonyms}`,
    i.antonyms && `  Trái nghĩa: ${i.antonyms}`,
    i.confusables && `  Dễ nhầm: ${i.confusables}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Tìm các thành ngữ (chuỗi chữ Hán 4+ ký tự) xuất hiện trong câu hỏi */
function candidates(text: string): string[] {
  const out = new Set<string>();
  for (const run of text.match(/[㐀-鿿]{3,}/g) || []) {
    for (let len = 4; len <= Math.min(8, run.length); len++)
      for (let s = 0; s + len <= run.length; s++) out.add(run.slice(s, s + len));
  }
  return [...out].slice(0, 30);
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const body = (await req.json().catch(() => ({}))) as { messages?: Msg[]; idiomId?: string; uiLang?: string };
  const messages = (body.messages || [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-16);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return new Response("Thiếu câu hỏi", { status: 400 });
  }

  if (!hasGemini()) {
    return new Response(
      body.uiLang === "zh" ? "⚠️ 服务器尚未配置 GEMINI_API_KEY。" : "⚠️ Chatbot chưa được cấu hình GEMINI_API_KEY trên máy chủ.",
      { headers: { "content-type": "text/plain; charset=utf-8" } }
    );
  }

  // Ngữ cảnh: thành ngữ đang xem + thành ngữ được nhắc trong câu hỏi gần nhất
  const ctx: Idiom[] = [];
  if (body.idiomId) {
    const cur = await getIdiom(String(body.idiomId));
    if (cur) ctx.push(cur);
  }
  const last = messages[messages.length - 1].content;
  const found = await getIdiomsByHanzi(candidates(last));
  for (const f of found.slice(0, 4)) {
    if (!ctx.some((c) => c.hanzi === f.hanzi)) {
      const full = await getIdiom(String(f.id));
      if (full) ctx.push(full);
    }
  }
  // #28: ngôn ngữ trả lời theo CÂU HỎI VỪA GỬI (không kẹt ngôn ngữ cũ)
  const detected = detectReplyLang(last, body.uiLang === "zh" ? "zh" : "vi");
  const langLine =
    detected.lang === "zh"
      ? "\n\nNGÔN NGỮ TRẢ LỜI BẮT BUỘC: 简体中文（全文只用简体中文）。"
      : `\n\nNGÔN NGỮ TRẢ LỜI BẮT BUỘC: Tiếng Việt (toàn bộ bằng tiếng Việt).${
          detected.ambiguous ? ' Câu hỏi trộn hai ngôn ngữ ngang nhau: trả lời bằng tiếng Việt và cuối câu trả lời hỏi ngắn "Cháu muốn bác trả lời bằng tiếng Việt hay tiếng Trung?".' : ""
        }`;
  const system =
    SYSTEM +
    langLine +
    `\n\nNgười dùng tên: ${user.name}.` +
    (ctx.length
      ? `\n\nDỮ LIỆU TỪ KHO (thành ngữ người dùng đang xem hoặc nhắc tới):\n${ctx.map(describe).join("\n")}`
      : "\n\n(Không có dữ liệu kho cho câu hỏi này — dùng kiến thức của bạn, thận trọng.)");

  const history: ChatTurn[] = messages.map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.content.slice(0, 4000) }],
  }));

  try {
    const gen = await geminiStream({ history, system });
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const t of gen) controller.enqueue(encoder.encode(t));
        } catch (e) {
          console.error("Stream lỗi:", e);
          controller.enqueue(encoder.encode("\n\n⚠️ Kết nối AI bị gián đoạn, bạn thử hỏi lại nhé."));
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" },
    });
  } catch (e) {
    console.error("Lỗi API Chat:", e);
    const msg = String((e as Error)?.message || "");
    const text = /429|RESOURCE_EXHAUSTED/.test(msg)
      ? "⚠️ AI đang hết lượt miễn phí (quota). Bạn đợi một lát rồi hỏi lại nhé!"
      : "⚠️ AI tạm thời không phản hồi. Bạn thử lại sau ít phút nhé.";
    return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
