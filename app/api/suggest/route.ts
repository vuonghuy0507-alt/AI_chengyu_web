import { NextResponse } from "next/server";
import { getIdiomsByHanzi } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { isResponse, requireUser } from "@/lib/api";

interface Guess {
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
}

// AI đoán từ: người dùng gõ chưa đủ/chưa đúng (pinyin không dấu, gõ sai, mô tả nghĩa tiếng Việt...)
export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { q } = (await req.json().catch(() => ({}))) as { q?: string };
  const query = (q || "").trim().slice(0, 80);
  if (!query || !hasGemini()) return NextResponse.json({ items: [], guesses: [] });

  try {
    const guesses = await geminiJSON<Guess[]>({
      temperature: 0.3,
      prompt: `Người học tiếng Trung người Việt đang gõ vào ô tìm kiếm thành ngữ (成语): "${query}".
Nội dung có thể là chữ Hán chưa đủ/gõ sai, pinyin không dấu hoặc sai chính tả, hoặc mô tả nghĩa bằng tiếng Việt/tiếng Trung.
Hãy đoán tối đa 5 thành ngữ tiếng Trung (giản thể, thường 4 chữ) mà người dùng có khả năng muốn tìm nhất, sắp xếp từ khả năng cao đến thấp.
Chỉ trả về JSON mảng: [{"hanzi":"...","pinyin":"pinyin có dấu thanh, cách nhau bằng dấu cách","meaning_vn":"nghĩa tiếng Việt ngắn gọn"}]`,
    });
    const list = Array.isArray(guesses) ? guesses.filter((g) => g && g.hanzi).slice(0, 5) : [];
    const found = await getIdiomsByHanzi(list.map((g) => g.hanzi));
    const foundSet = new Set(found.map((f) => f.hanzi));
    return NextResponse.json({
      items: found,
      guesses: list.filter((g) => !foundSet.has(g.hanzi)),
    });
  } catch (e) {
    console.error("AI gợi ý lỗi:", e);
    return NextResponse.json({ items: [], guesses: [] });
  }
}
