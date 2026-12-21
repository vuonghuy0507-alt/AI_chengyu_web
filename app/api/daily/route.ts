import { NextResponse } from "next/server";
import { getIdiomsByHanziFull, randomCommonIdiom, searchIdioms, getIdiomsByIds } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { isResponse, requireUser } from "@/lib/api";
import { readJson, writeJson } from "@/lib/store";
import type { Idiom } from "@/lib/types";

/**
 * Thông điệp may mắn của game "Câu cá lấy may" — MỖI NGƯỜI 1 LẦN / NGÀY (lưu ở máy chủ, đồng bộ mọi thiết bị).
 * - GET  ?day=YYYY-MM-DD                  -> thông điệp đã nhận hôm nay (hoặc null)
 * - POST {action:"prepare", day, lang, double} -> chuẩn bị sẵn ngay khi cá cắn câu (chưa tính là đã câu)
 * - POST {action:"claim", day, fish}       -> kéo cá lên thành công: chốt thông điệp của hôm nay
 * Thành ngữ luôn lấy TỪ KHO (không để AI bịa); cá điểm cao (double) = 2 thành ngữ liên quan + lời chúc dùng cả hai.
 */
type Lang = "vi" | "zh";
interface IdiomOut {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning_vn: string;
  meaning_cn: string;
  hsk_level: string | number | null;
}
interface DailyData {
  idiom: IdiomOut;
  hanviet: string;
  second?: { idiom: IdiomOut; hanviet: string } | null;
  wish: string;
  lang: Lang;
  fish?: { id: string; vi: string; zh: string; rarity: string; pts?: number } | null;
}
interface DailyFile {
  day: string;
  final: DailyData | null;
  pending: { double: boolean; lang: Lang; data: DailyData } | null;
}

const path = (uid: string) => `users/${uid}/daily.json`;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const vnDay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const out = (i: Idiom): IdiomOut => ({ id: String(i.id), hanzi: i.hanzi, pinyin: i.pinyin, meaning_vn: i.meaning_vn || "", meaning_cn: i.meaning_cn || "", hsk_level: i.hsk_level ?? null });

const FALLBACK = {
  vi: [
    "Hôm nay bác ngư dân kéo lên “{w}” — chúc bạn một ngày thuận buồm xuôi gió: việc gì bắt tay vào cũng suôn sẻ, học đâu nhớ đó, ra khơi là có cá!",
    "Biển gửi bạn “{w}”: mong hôm nay mọi dự định của bạn đều tròn trịa, gặp người tốt, gặp chuyện vui, và cuối ngày mang về một khoang thuyền đầy niềm vui.",
  ],
  zh: ["今天渔夫为你钓到了“{w}”——愿你今天一帆风顺，学有所成，凡事顺心如意，满载而归！", "大海送你“{w}”：愿你今天所想皆如愿，所行皆坦途，遇见好人好事，收获满满的快乐。"],
};

async function relatedIdiom(a: Idiom, lang: Lang): Promise<Idiom | null> {
  // 1) AI gợi ý thành ngữ cùng chủ đề / bổ trợ ý nghĩa -> chỉ nhận cái CÓ TRONG KHO
  if (hasGemini()) {
    try {
      const r = await geminiJSON<{ list: string[] }>({
        temperature: 0.6,
        prompt: `成语：${a.hanzi}（${a.meaning_cn || ""}）。
请列出 12 个与它内容相关、可以一起用来祝福别人的常用四字成语（同一主题、意思相近或相辅相成，都要寓意吉祥或积极）。只要简体中文成语本身，不要解释，不要包含“${a.hanzi}”本身。
只返回 JSON：{"list":["...","..."]}`,
      });
      const names = (r?.list || []).map((x) => String(x).trim()).filter((x) => x && x !== a.hanzi);
      if (names.length) {
        const rows = await getIdiomsByHanziFull(names);
        const order = new Map(names.map((n, i) => [n, i]));
        rows.sort((x, y) => (order.get(x.hanzi) ?? 99) - (order.get(y.hanzi) ?? 99));
        const pick = rows.find((x) => x.hanzi !== a.hanzi && (lang === "zh" ? x.meaning_cn : x.meaning_vn || x.meaning_cn));
        if (pick) return pick;
      }
    } catch (e) {
      console.error("[daily] gợi ý thành ngữ liên quan lỗi:", (e as Error).message);
    }
  }
  // 2) Dự phòng: thành ngữ có chung một chữ (không phải hư từ)
  const skip = new Set([..."一不之而其以为所无有如于者也"]);
  for (const ch of [...a.hanzi].filter((c) => !skip.has(c))) {
    const lite = (await searchIdioms(ch, 12)).filter((x) => x.hanzi !== a.hanzi);
    if (lite.length) {
      const full = await getIdiomsByIds([String(lite[Math.floor(Math.random() * lite.length)].id)]);
      if (full[0]) return full[0];
    }
  }
  return null;
}

async function writeWish(name: string, lang: Lang, a: Idiom, b: Idiom | null): Promise<string> {
  const zh = lang === "zh";
  const pool = zh ? FALLBACK.zh : FALLBACK.vi;
  const fallback = pool[Math.floor(Math.random() * pool.length)].replace("{w}", b ? `${a.hanzi}”、“${b.hanzi}` : a.hanzi);
  if (!hasGemini()) return fallback;
  const info = (i: Idiom) => `${i.hanzi}（${i.pinyin}）：${zh ? i.meaning_cn || "" : i.meaning_vn || i.meaning_cn || ""}`;
  try {
    const r = await geminiJSON<{ wish: string }>({
      temperature: 0.95,
      system: zh
        ? "你是温暖、细腻、有文采的中文老师，擅长用成语为学生写吉祥的祝福。"
        : "Bạn là cô giáo tiếng Trung ấm áp, tinh tế, viết lời chúc may mắn đầu ngày bằng thành ngữ cho học sinh Việt Nam.",
      prompt: zh
        ? `学生${name}（学习中文的越南学生）今天在“钓鱼求好运”游戏中${b ? "钓到了一条稀有的大鱼，带回两句成语" : "钓到了一句成语"}：
${info(a)}
${b ? info(b) : ""}
请写一段给${name}的今日祝福（${b ? "70–110" : "40–70"}字，简体中文）：
- 有清楚具体的情境（今天的学习、工作、与人相处或生活中的一件事），细腻、真诚，寓意吉祥、好运；
- ${b ? "两句成语都要用上并写出汉字，用它们之间的联系把祝福串起来，用法要贴合释义" : "要用上这句成语并写出汉字，用法贴合释义"}；
- 不要说教，可以有一点海洋或钓鱼的意象，可加一个海洋表情符号。
只返回 JSON：{"wish":"..."}`
        : `Bạn học ${name} (người Việt học tiếng Trung) vừa ${b ? "câu được một con cá hiếm, mang về HAI thành ngữ" : "câu được một thành ngữ"} trong trò chơi "Câu cá lấy may" đầu ngày:
${info(a)}
${b ? info(b) : ""}
Viết lời chúc may mắn cho hôm nay dành riêng cho ${name} (${b ? "60–100" : "35–60"} từ, tiếng Việt):
- Có ngữ cảnh rõ ràng, cụ thể (một việc trong ngày: học tập, công việc, thi cử, gặp gỡ bạn bè, gia đình…), tỉ mỉ, chân thành, mang hàm ý cầu chúc điều may, điều lành.
- ${b ? "Dùng CẢ HAI thành ngữ (viết nguyên chữ Hán, có thể kèm nghĩa ngắn), nối hai ý với nhau thành một lời chúc liền mạch, dùng đúng nghĩa." : "Dùng thành ngữ này (viết nguyên chữ Hán), dùng đúng nghĩa."}
- Không giảng giải khô khan; có thể điểm xuyết hình ảnh biển, ra khơi, câu cá; có thể thêm 1 emoji biển. Chỉ viết tiếng Việt (ngoài chữ Hán của thành ngữ).
Chỉ trả về JSON: {"wish":"..."}`,
    });
    const w = String(r?.wish || "").trim();
    if (w && w.includes(a.hanzi) && (!b || w.includes(b.hanzi))) return w;
    if (w && w.includes(a.hanzi) && b) return w; // thiếu thành ngữ 2 vẫn tạm dùng
    return fallback;
  } catch (e) {
    console.error("[daily] AI lời chúc lỗi:", (e as Error).message);
    return fallback;
  }
}

async function build(name: string, lang: Lang, double: boolean): Promise<DailyData | null> {
  const a = await randomCommonIdiom();
  if (!a) return null;
  const b = double ? await relatedIdiom(a, lang) : null;
  const wish = await writeWish(name, lang, a, b);
  await ensureHanviet(b ? [a, b] : [a]);
  return {
    idiom: out(a),
    hanviet: hanvietOf(a.hanzi, a.pinyin),
    second: b ? { idiom: out(b), hanviet: hanvietOf(b.hanzi, b.pinyin) } : null,
    wish,
    lang,
  };
}

export async function GET(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const q = new URL(req.url).searchParams.get("day") || "";
  const day = DAY_RE.test(q) ? q : vnDay();
  const f = await readJson<DailyFile | null>(path(user.id), null);
  return NextResponse.json({ data: f && f.day === day ? f.final : null });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const b = (await req.json().catch(() => ({}))) as { action?: string; day?: string; lang?: string; double?: boolean; fish?: DailyData["fish"] };
  const lang: Lang = b.lang === "zh" ? "zh" : "vi";
  const day = b.day && DAY_RE.test(b.day) ? b.day : vnDay();
  const action = b.action || "legacy";
  let f = await readJson<DailyFile | null>(path(user.id), null);
  if (!f || f.day !== day) f = { day, final: null, pending: null };

  // đã câu hôm nay rồi -> trả lại đúng thông điệp đó (không câu lại)
  if (f.final) return NextResponse.json({ ...f.final, already: true });

  if (action === "prepare" || action === "legacy") {
    const double = !!b.double;
    if (!f.pending || f.pending.double !== double || f.pending.lang !== lang) {
      const data = await build(user.name || "bạn", lang, double);
      if (!data) return NextResponse.json({ error: "Kho thành ngữ đang trống" }, { status: 404 });
      f.pending = { double, lang, data };
      await writeJson(path(user.id), f).catch(() => {});
    }
    if (action === "prepare") return NextResponse.json(f.pending.data);
  }

  // claim (hoặc kiểu cũ): chốt thông điệp hôm nay
  if (!f.pending || (action === "claim" && typeof b.double === "boolean" && f.pending.double !== b.double)) {
    const data = await build(user.name || "bạn", lang, !!b.double);
    if (!data) return NextResponse.json({ error: "Kho thành ngữ đang trống" }, { status: 404 });
    f.pending = { double: !!b.double, lang, data };
  }
  const fish = b.fish && typeof b.fish.id === "string" ? { id: b.fish.id.slice(0, 20), vi: String(b.fish.vi || "").slice(0, 40), zh: String(b.fish.zh || "").slice(0, 20), rarity: String(b.fish.rarity || "").slice(0, 12), pts: Number(b.fish.pts) || 0 } : null;
  f.final = { ...f.pending.data, fish };
  f.pending = null;
  await writeJson(path(user.id), f);
  return NextResponse.json(f.final);
}
