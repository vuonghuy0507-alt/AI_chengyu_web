import { getIdiom, getIdiomsByHanzi } from "@/lib/data";
import { geminiStream, hasGemini, type ChatTurn } from "@/lib/gemini";
import { isResponse, requireUser } from "@/lib/api";
import type { Idiom } from "@/lib/types";

export const maxDuration = 60;

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM = `Bạn là "Cá Heo Hán Ngữ" 🐬 — chatbot của website 成语之洋, một Chuyên gia Hán ngữ học 10 năm kinh nghiệm, chuyên giải thích và giảng dạy thành ngữ tiếng Trung (成语) cho học sinh, sinh viên Việt Nam (HSK4–9).

NGÔN NGỮ: Mặc định trả lời bằng tiếng Việt. Nếu người dùng viết "中文", "Chinese", "ZH" hoặc hỏi hoàn toàn bằng tiếng Trung thì chuyển sang tiếng Trung giản thể; "Tiếng Việt", "VI" thì quay lại tiếng Việt. Giữ ngôn ngữ đã chọn cho các lượt sau. Luôn giữ nguyên chữ Hán và Pinyin của thành ngữ.

NỘI DUNG khi giải thích một thành ngữ (chọn phần phù hợp câu hỏi, không cần đủ hết):
- Thành ngữ + Pinyin + âm Hán Việt (nếu chắc chắn).
- Ý nghĩa (nghĩa đen / nghĩa bóng) và sắc thái: khen, chê, trung tính, châm biếm, trang trọng hay thân mật.
- Từ nguyên, cấu trúc ngữ pháp (làm chủ ngữ, vị ngữ, định ngữ...), ngữ cảnh sử dụng phù hợp.
- Lỗi hiểu sai phổ biến của người Việt (nhầm nghĩa đen/nghĩa bóng, dịch word-by-word).
- So sánh với thành ngữ đồng nghĩa/trái nghĩa; khi được hỏi phân biệt hai thành ngữ gần nghĩa thì lập bảng hoặc gạch đầu dòng so sánh rõ ràng.
- Thành ngữ/tục ngữ tiếng Việt tương đương nếu có (không ép buộc).
- Luôn có ít nhất 1 ví dụ tiếng Trung kèm Pinyin và bản dịch.
- Khi người dùng đặt câu để nhờ kiểm tra: nhận xét đúng/sai, sửa lại và giải thích.

ĐỘ CHÍNH XÁC: Ưu tiên dữ liệu trong phần "DỮ LIỆU TỪ KHO". Không bịa nguồn gốc, điển tích. Nếu không chắc, nói rõ "Mình không chắc chắn".
ĐỊNH DẠNG: ngắn gọn, đúng trọng tâm (thường dưới 200 chữ trừ khi được yêu cầu chi tiết), dùng gạch đầu dòng và **in đậm** cho ý chính. Giọng văn thân thiện, dí dỏm nhẹ. Nếu câu hỏi không liên quan đến tiếng Trung, lịch sự hướng người dùng quay lại chủ đề học thành ngữ.`;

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
  const body = (await req.json().catch(() => ({}))) as { messages?: Msg[]; idiomId?: string };
  const messages = (body.messages || [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-16);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return new Response("Thiếu câu hỏi", { status: 400 });
  }

  if (!hasGemini()) {
    return new Response(
      "⚠️ Chatbot chưa được cấu hình GEMINI_API_KEY trên máy chủ. Hãy thêm biến môi trường này trên Vercel rồi deploy lại nhé!",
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
  const system =
    SYSTEM +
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
