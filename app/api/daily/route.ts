import { NextResponse } from "next/server";
import { randomIdiom } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";

const FALLBACK = {
  vi: [
    "Hôm nay bác ngư dân kéo lên “{w}” — chúc bạn học đâu nhớ đó, ra khơi là có cá!",
    "Thông điệp của biển: nhớ “{w}”, và nhớ uống đủ nước — cá còn phải uống mà!",
    "Lưới đầy rồi! Chúc bạn một ngày thuận buồm xuôi gió cùng “{w}”.",
  ],
  zh: ["今天渔夫钓到了“{w}”——祝你学一个记一个，出海必有收获！", "大海的寄语：记住“{w}”，也记得多喝水哦！", "满载而归！愿你今天一帆风顺，与“{w}”同行。"],
};

/**
 * Câu cá thành ngữ: thành ngữ lấy NGẪU NHIÊN TỪ KHO Supabase (không để AI bịa),
 * giữ nguyên chữ Hán; AI chỉ viết câu chúc theo ngôn ngữ giao diện.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { lang } = (await req.json().catch(() => ({}))) as { lang?: string };
  const zh = lang === "zh";
  const idiom = await randomIdiom();
  if (!idiom) return NextResponse.json({ error: "Kho thành ngữ đang trống" }, { status: 404 });

  const pool = zh ? FALLBACK.zh : FALLBACK.vi;
  let wish = pool[Math.floor(Math.random() * pool.length)].replace("{w}", idiom.hanzi);
  if (hasGemini()) {
    try {
      const r = await geminiJSON<{ wish: string }>({
        temperature: 1,
        prompt: zh
          ? `今日成语：${idiom.hanzi}（${idiom.pinyin}）。释义：${idiom.meaning_cn || ""}
用户${user.name}是学习中文的越南学生，刚在“出海钓成语”游戏中钓到这个成语。请写一句幽默、积极的简体中文祝福语（不超过40字），巧妙结合成语含义，可加一个海洋表情符号。只用中文。
只返回JSON：{"wish":"..."}`
          : `Thành ngữ hôm nay: ${idiom.hanzi} (${idiom.pinyin}). Nghĩa: ${idiom.meaning_vn || idiom.meaning_cn || ""}
Người dùng ${user.name} là học sinh Việt Nam học tiếng Trung, vừa "câu" được thành ngữ này trong trò chơi Ra khơi câu thành ngữ.
Viết 1 câu chúc tiếng Việt hài hước, tích cực (tối đa 40 từ), chơi chữ dựa trên ý nghĩa thành ngữ, có thể thêm 1 emoji biển. Chỉ dùng tiếng Việt (được nhắc nguyên chữ Hán của thành ngữ).
Chỉ trả về JSON: {"wish":"..."}`,
      });
      if (r?.wish) wish = r.wish;
    } catch (e) {
      console.error("Daily AI lỗi:", e);
    }
  }

  await ensureHanviet([idiom]);
  return NextResponse.json({
    idiom: { id: idiom.id, hanzi: idiom.hanzi, pinyin: idiom.pinyin, meaning_vn: idiom.meaning_vn || "", meaning_cn: idiom.meaning_cn || "", hsk_level: idiom.hsk_level },
    hanviet: hanvietOf(idiom.hanzi, idiom.pinyin),
    wish,
    lang: zh ? "zh" : "vi",
  });
}
