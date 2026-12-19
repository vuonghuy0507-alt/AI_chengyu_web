import { NextResponse } from "next/server";
import { getIdiomsByIds } from "@/lib/data";
import { geminiJSON, hasGemini } from "@/lib/gemini";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { BLANK, type DescQ, type DragQ, type ExerciseSet, type FillQ, type TfQ } from "@/lib/exercise";
import { toTraditional } from "@/lib/hanviet";
import { splitPipe, type Idiom } from "@/lib/types";
import { HAN_RE } from "@/lib/pinyin";
import { confusablesFor, pickConfusableBlank, readingsOf } from "@/lib/confusable";

export const maxDuration = 60;

/** Tối đa số thành ngữ cho 1 lần tạo bài tập */
const MAX_IDIOMS = 30;
/** Mỗi lượt gọi AI tối đa ngần này thành ngữ (chia lượt chạy song song cho nhanh) */
const AI_CHUNK = 10;

const COMMON = "一人大心天不之为以而其中生无有日月山水风花自见言知行得成手口头马鱼龙虎";
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const chars = (s: string) => [...s].filter((c) => HAN_RE.test(c));

function examplesOf(i: Idiom): { zh: string; vi: string }[] {
  const zh = splitPipe(i.example_hanzi);
  const vi = splitPipe(i.example_vi);
  return zh
    .map((s, k) => ({ zh: s.replace(/[～~]/g, i.hanzi).replace(/★.*$/, "").trim(), vi: vi[k] || "" }))
    .filter((e) => e.zh.includes(i.hanzi));
}

/* -------------------- Sinh bài tập dự phòng (không cần AI) -------------------- */
function localFill(i: Idiom, all: Idiom[], aiBlanks?: number[], aiDistractors?: string[]): FillQ {
  const cs = chars(i.hanzi);
  const readings = readingsOf(cs, i.pinyin);
  const ex = new Set(cs);
  // Đục 1 chữ DỄ NHẦM nhất (nhiều chữ đồng âm/gần âm), không đục ngẫu nhiên.
  // Tôn trọng gợi ý của AI nếu chữ đó cũng thật sự có nhiều chữ dễ nhầm.
  const aiB = Array.isArray(aiBlanks) ? aiBlanks.find((b) => Number.isInteger(b) && b >= 0 && b < cs.length) : undefined;
  let blank = pickConfusableBlank(cs, readings);
  if (aiB !== undefined && confusablesFor(cs[aiB], readings[aiB], ex, 8).length >= 5) blank = aiB;
  const answer = cs[blank];

  const ranked = confusablesFor(answer, readings[blank], ex, 24);
  const aiOk = (aiDistractors || []).map((c) => String(c || "").trim()).filter((c) => [...c].length === 1 && HAN_RE.test(c) && c !== answer && !ex.has(c));
  const picks: string[] = [];
  const add = (c: string) => {
    if (picks.length < 5 && !picks.includes(c)) picks.push(c);
  };
  aiOk.filter((c) => ranked.includes(c)).forEach(add); // AI chọn chữ đồng âm + gần hình (vd 燥 -> 躁 噪)
  aiOk.filter((c) => !ranked.includes(c)).slice(0, 1).forEach(add); // tối đa 1 chữ chỉ gần hình
  ranked.forEach(add);
  // dự phòng hiếm gặp: chữ trong các thành ngữ khác
  for (const o of shuffle(all)) for (const c of chars(o.hanzi)) if (c !== answer && !ex.has(c)) add(c);
  for (const c of COMMON) if (c !== answer && !ex.has(c)) add(c);
  return {
    id: `fill-${i.id}`,
    idiomId: String(i.id),
    hanzi: i.hanzi,
    pinyin: i.pinyin,
    meaning_vn: i.meaning_vn || "",
    meaning_cn: i.meaning_cn || "",
    blanks: [blank],
    options: shuffle([answer, ...picks]),
  };
}

function localDrag(i: Idiom): DragQ {
  const ex = examplesOf(i)[0];
  const m = { meaning_vn: i.meaning_vn || "", meaning_cn: i.meaning_cn || "" };
  if (ex) return { id: `drag-${i.id}`, idiomId: String(i.id), hanzi: i.hanzi, sentence: ex.zh.replace(i.hanzi, BLANK), vi: ex.vi, ...m };
  return {
    id: `drag-${i.id}`,
    idiomId: String(i.id),
    hanzi: i.hanzi,
    sentence: `${BLANK}：${i.meaning_cn || i.meaning_vn || ""}`,
    vi: i.meaning_vn || "",
    ...m,
  };
}

function localTf(i: Idiom, all: Idiom[], k: number): TfQ {
  const others = all.filter((o) => o.id !== i.id && examplesOf(o).length);
  const mine = examplesOf(i);
  const makeFalse = others.length > 0 && (k % 2 === 1 || !mine.length);
  if (makeFalse) {
    const o = others[Math.floor(Math.random() * others.length)];
    const ex = examplesOf(o)[0];
    return {
      id: `tf-${i.id}`,
      idiomId: String(i.id),
      hanzi: i.hanzi,
      sentence: ex.zh.replace(o.hanzi, i.hanzi),
      correct: false,
      explanation_vi: o.meaning_vn && i.meaning_vn ? `Câu này cần thành ngữ mang nghĩa “${o.meaning_vn}” (đáp án phù hợp: “${o.hanzi}”), còn “${i.hanzi}” nghĩa là “${i.meaning_vn}”.` : "",
      explanation_zh: o.meaning_cn && i.meaning_cn ? `此句语境应为“${o.meaning_cn}”，宜用“${o.hanzi}”；而“${i.hanzi}”的意思是“${i.meaning_cn}”。` : "",
    };
  }
  const ex = mine[0];
  return {
    id: `tf-${i.id}`,
    idiomId: String(i.id),
    hanzi: i.hanzi,
    sentence: ex ? ex.zh : `${i.hanzi}`,
    correct: true,
    explanation_vi: i.meaning_vn ? `“${i.hanzi}” nghĩa là “${i.meaning_vn}”, phù hợp với ngữ cảnh câu.${ex?.vi ? ` Dịch câu: ${ex.vi}` : ""}` : "",
    explanation_zh: i.meaning_cn ? `“${i.hanzi}”意为“${i.meaning_cn}”，与句子语境相符。` : "",
  };
}

/* -------------------- Gemini sinh bài tập -------------------- */
interface AiOut {
  fill?: { hanzi: string; blanks: number[]; distractors: string[] }[];
  drag?: { hanzi: string; sentence: string; vi: string }[];
  tf?: { hanzi: string; sentence: string; correct: boolean; explanation_vi?: string; explanation_zh?: string }[];
  desc?: { hanzi: string; description_zh: string; description_vi: string }[];
}

/** Che thành ngữ (và từng chữ của nó nếu đứng liền) khỏi câu miêu tả để không lộ đáp án */
function mask(text: string, hanzi: string) {
  return text.split(hanzi).join("＿＿＿＿");
}

function makeDesc(i: Idiom, ai?: { description_zh?: string; description_vi?: string }): DescQ {
  const ex = examplesOf(i)[0];
  const zhAi = typeof ai?.description_zh === "string" && ai.description_zh.trim() && !ai.description_zh.includes(i.hanzi) ? ai.description_zh.trim() : "";
  const viAi = typeof ai?.description_vi === "string" ? ai.description_vi.trim() : "";
  const trad = toTraditional(i.hanzi);
  return {
    id: `desc-${i.id}`,
    idiomId: String(i.id),
    hanzi: i.hanzi,
    accepted: [...new Set([i.hanzi, trad])],
    pinyin: i.pinyin,
    meaning_vn: i.meaning_vn || "",
    meaning_cn: i.meaning_cn || "",
    example: ex?.zh || "",
    example_vi: ex?.vi || "",
    desc_zh: zhAi || mask(i.meaning_cn || "", i.hanzi),
    // nghĩa tiếng Việt thường mở đầu bằng nghĩa đen (lộ đáp án) -> chỉ lấy phần nghĩa bóng sau dấu ";"
    desc_vi: viAi || (i.meaning_vn || "").split(/[;；]/).slice(1).join(";").trim() || i.meaning_vn || "",
  };
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: string[] };
  if (!Array.isArray(ids) || !ids.length) return errorJson("Hãy chọn ít nhất 1 thành ngữ", 400);
  if (ids.length > MAX_IDIOMS) return errorJson(`Mỗi lần tạo bài tập tối đa ${MAX_IDIOMS} thành ngữ`, 400);
  const idioms = shuffle(await getIdiomsByIds(ids.slice(0, MAX_IDIOMS).map(String)));
  if (!idioms.length) return errorJson("Không tìm thấy thành ngữ", 404);

  let ai: AiOut | null = null;
  if (hasGemini()) {
    // chia nhóm <= AI_CHUNK thành ngữ, gọi song song (30 thành ngữ vẫn kịp trong thời gian cho phép)
    const chunks: Idiom[][] = [];
    for (let k = 0; k < idioms.length; k += AI_CHUNK) chunks.push(idioms.slice(k, k + AI_CHUNK));
    const ask = async (chunk: Idiom[]): Promise<AiOut> => {
      const list = chunk
        .map((i, k) => `${k + 1}. ${i.hanzi} (${i.pinyin}) — ${i.meaning_vn || i.meaning_cn || ""}`)
        .join("\n");
      return await geminiJSON<AiOut>({
        temperature: 0.7,
        system:
          "Bạn là giáo viên tiếng Trung giàu kinh nghiệm, soạn bài tập thành ngữ cho học sinh Việt Nam trình độ HSK4-9. Câu ví dụ phải tự nhiên, đúng ngữ pháp, giản thể.",
        prompt: `Danh sách thành ngữ:
${list}

Soạn bộ bài tập, MỖI thành ngữ đúng 1 câu cho MỖI dạng (4 dạng) (giữ nguyên chữ Hán của thành ngữ trong trường "hanzi"):
1) "fill" — Điền chữ Hán khuyết: "blanks" là [vị trí] (bắt đầu từ 0) của ĐÚNG 1 chữ mà học sinh DỄ VIẾT NHẦM nhất (có chữ đồng âm/gần hình hay bị viết sai, vd 口干舌燥 → 燥 hay nhầm 躁; 一见钟情 → 情 hay nhầm 青/清); "distractors" là 6 chữ Hán đơn DỄ NHẦM nhất với chữ đó: ưu tiên chữ đồng âm hoặc gần âm có bộ phận giống nhau (vd 燥: 躁 噪 澡 操 造 灶), KHÔNG trùng đáp án, KHÔNG có trong thành ngữ.
2) "drag" — Kéo thả: một câu tiếng Trung ngữ cảnh rõ ràng, trong đó vị trí thành ngữ được thay bằng "${BLANK}"; "vi" là bản dịch tiếng Việt của câu hoàn chỉnh. Ngữ cảnh các câu phải đủ khác nhau để chỉ có 1 thành ngữ phù hợp.
3) "tf" — Đúng/Sai: một câu tiếng Trung CÓ CHỨA nguyên văn thành ngữ. Khoảng một nửa số câu dùng ĐÚNG ngữ cảnh (correct=true), nửa còn lại dùng SAI (sai nghĩa, sai sắc thái khen/chê, hoặc nhầm nghĩa đen) (correct=false). "explanation_vi" giải thích ngắn CHỈ bằng tiếng Việt vì sao đúng/sai (chữ Hán trích dẫn đặt trong ngoặc kép), kèm dịch câu; "explanation_zh" là lời giải thích tương đương CHỈ bằng tiếng Trung giản thể (không kèm tiếng Việt).
4) "desc" — Miêu tả để đoán thành ngữ: "description_zh" là 1 câu tiếng Trung ngắn gọn miêu tả ý nghĩa/tình huống/trạng thái mà thành ngữ diễn tả (KHÔNG được chứa thành ngữ hay để lộ quá 1 chữ của nó), ví dụ với 半信半疑: "听了对方的话，有些相信，又有些怀疑。"; "description_vi" là bản dịch tiếng Việt của câu miêu tả đó.

Chỉ trả về JSON:
{"fill":[{"hanzi":"","blanks":[0],"distractors":[""]}],"drag":[{"hanzi":"","sentence":"","vi":""}],"tf":[{"hanzi":"","sentence":"","correct":true,"explanation_vi":"","explanation_zh":""}],"desc":[{"hanzi":"","description_zh":"","description_vi":""}]}`,
      });
    };
    const res = await Promise.allSettled(chunks.map(ask));
    const merged: AiOut = { fill: [], drag: [], tf: [], desc: [] };
    let ok = 0;
    for (const r of res) {
      if (r.status !== "fulfilled" || !r.value) {
        if (r.status === "rejected") console.error("Gemini bài tập lỗi (1 nhóm), dùng bộ sinh dự phòng:", r.reason);
        continue;
      }
      ok++;
      for (const key of ["fill", "drag", "tf", "desc"] as const) {
        const v = r.value[key];
        if (Array.isArray(v)) (merged[key] as unknown[]).push(...v);
      }
    }
    if (ok) ai = merged;
  }

  let usedAi = 0;
  let usedLocal = 0;
  const fill: FillQ[] = [];
  const drag: DragQ[] = [];
  const tf: TfQ[] = [];
  const desc: DescQ[] = [];
  // Gemini đôi khi trả sai kiểu -> chỉ dùng khi đúng là mảng
  const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
  const aiFill = arr<NonNullable<AiOut["fill"]>[number]>(ai?.fill);
  const aiDrag = arr<NonNullable<AiOut["drag"]>[number]>(ai?.drag);
  const aiTf = arr<NonNullable<AiOut["tf"]>[number]>(ai?.tf);
  const aiDesc = arr<NonNullable<AiOut["desc"]>[number]>(ai?.desc);
  idioms.forEach((i, k) => {
    const f = aiFill.find((x) => x?.hanzi === i.hanzi);
    fill.push(localFill(i, idioms, f?.blanks, f?.distractors));
    if (f) usedAi++;
    else usedLocal++;

    const d = aiDrag.find((x) => x?.hanzi === i.hanzi);
    if (d && typeof d.sentence === "string" && d.sentence.includes(BLANK) && !d.sentence.includes(i.hanzi)) {
      drag.push({ id: `drag-${i.id}`, idiomId: String(i.id), hanzi: i.hanzi, sentence: d.sentence, vi: d.vi || "", meaning_vn: i.meaning_vn || "", meaning_cn: i.meaning_cn || "" });
      usedAi++;
    } else {
      drag.push(localDrag(i));
      usedLocal++;
    }

    const t = aiTf.find((x) => x?.hanzi === i.hanzi);
    if (t && typeof t.sentence === "string" && t.sentence.includes(i.hanzi) && typeof t.correct === "boolean") {
      const loc = localTf(i, idioms, k);
      tf.push({
        id: `tf-${i.id}`,
        idiomId: String(i.id),
        hanzi: i.hanzi,
        sentence: t.sentence,
        correct: t.correct,
        explanation_vi: t.explanation_vi || (loc.correct === t.correct ? loc.explanation_vi : ""),
        explanation_zh: t.explanation_zh || (loc.correct === t.correct ? loc.explanation_zh : ""),
      });
      usedAi++;
    } else {
      tf.push(localTf(i, idioms, k));
      usedLocal++;
    }

    const ds = aiDesc.find((x) => x?.hanzi === i.hanzi);
    desc.push(makeDesc(i, ds));
    if (ds) usedAi++;
    else usedLocal++;
  });

  const result: ExerciseSet = {
    fill,
    drag: shuffle(drag),
    tf: shuffle(tf),
    desc: shuffle(desc),
    source: usedLocal === 0 ? "ai" : usedAi === 0 ? "local" : "mixed",
  };
  return NextResponse.json(result);
}
