import { NextResponse } from "next/server";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { errorJson, isResponse, requireUser } from "@/lib/api";

// Nhận dạng chữ Hán viết tay bằng Gemini (ảnh PNG từ khung vẽ)
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  if (!hasGemini()) return errorJson("Chưa cấu hình GEMINI_API_KEY", 503);
  const { image } = (await req.json().catch(() => ({}))) as { image?: string };
  const m = image?.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!m || m[2].length > 2_000_000) return errorJson("Ảnh không hợp lệ", 400);
  try {
    const r = await geminiJSON<{ candidates: string[] }>({
      temperature: 0.1,
      prompt: [
        { inlineData: { mimeType: m[1], data: m[2] } },
        {
          text: `Đây là chữ Hán viết tay (nét đen trên nền trắng) do người học vẽ. Hãy nhận dạng.
Nếu là một chữ: đưa ra tối đa 8 chữ Hán giản thể ứng viên, khả năng cao nhất trước.
Nếu viết nhiều chữ: ứng viên đầu tiên là cả chuỗi, sau đó là các chữ riêng lẻ.
Chỉ trả về JSON: {"candidates":["...","..."]}`,
        },
      ],
    });
    const list = (r?.candidates || []).filter((c) => typeof c === "string" && /[㐀-鿿]/.test(c)).slice(0, 8);
    return NextResponse.json({ candidates: list });
  } catch (e) {
    console.error("Handwriting lỗi:", e);
    return errorJson("AI chưa nhận dạng được, thử lại nhé");
  }
}
