import { NextResponse } from "next/server";
import { randomIdiom } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";

const FALLBACK_WISHES = [
  "Hôm nay câu được “{w}” — chúc bạn học đâu nhớ đó, cá to cá nhỏ gì cũng dính câu!",
  "Ngư phủ báo tin: “{w}” đã cắn câu. Chúc bạn một ngày thuận buồm xuôi gió, HSK lên level như diều gặp gió!",
  "Thông điệp của biển cả: hãy nhớ “{w}”, và nhớ uống đủ nước — cá còn phải uống mà!",
  "Bạn vừa kéo lên “{w}”! Chúc hôm nay deadline ngoan như cá vàng, còn bạn thông minh như cá heo.",
];

export async function POST() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const idiom = await randomIdiom();
  if (!idiom) return NextResponse.json({ error: "Kho thành ngữ đang trống" }, { status: 404 });

  let meaning = idiom.meaning_vn || "";
  let wish = FALLBACK_WISHES[Math.floor(Math.random() * FALLBACK_WISHES.length)].replace("{w}", idiom.hanzi);

  if (hasGemini()) {
    try {
      const r = await geminiJSON<{ meaning_vn: string; wish: string }>({
        temperature: 1,
        prompt: `Thành ngữ tiếng Trung hôm nay: ${idiom.hanzi} (${idiom.pinyin}).
释义: ${idiom.meaning_cn || ""}
Nghĩa tiếng Việt (nếu có): ${idiom.meaning_vn || "chưa có"}
Người dùng ${user.name} là học sinh/sinh viên Việt Nam học tiếng Trung vừa "câu" được thành ngữ này trong trò chơi câu cá buổi sáng.
Hãy trả về JSON: {"meaning_vn":"nghĩa tiếng Việt ngắn gọn (giữ nguyên nếu đã có)","wish":"1 câu chúc tiếng Việt hài hước, dí dỏm, tích cực (tối đa 40 từ) chơi chữ dựa trên ý nghĩa thành ngữ, có thể thêm 1 emoji biển"}`,
      });
      if (r?.wish) wish = r.wish;
      if (!meaning && r?.meaning_vn) meaning = r.meaning_vn;
    } catch (e) {
      console.error("Daily AI lỗi:", e);
    }
  }
  if (!meaning) meaning = idiom.meaning_cn || "";

  return NextResponse.json({
    idiom: { id: idiom.id, hanzi: idiom.hanzi, pinyin: idiom.pinyin, meaning_vn: meaning, hsk_level: idiom.hsk_level },
    hanviet: hanvietOf(idiom.hanzi, idiom.pinyin),
    wish,
  });
}
