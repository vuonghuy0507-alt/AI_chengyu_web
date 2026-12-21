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

/* -------------------- Dạng 2 (kéo thả) & 3 (đúng/sai): câu do AI tự soạn -------------------- */
const SENT_SYSTEM = `Bạn là giáo viên tiếng Trung soạn đề luyện thành ngữ cho học sinh Việt Nam trình độ HSK5–HSK6 (chuẩn HSK 2.0 cũ).
Yêu cầu chung cho MỌI câu tiếng Trung bạn viết:
- Tự soạn câu MỚI, tình huống hiện đại, gần gũi: học tập, thi cử, công việc, gia đình, bạn bè, du lịch, mua sắm, mạng xã hội, thể thao, khởi nghiệp…; KHÔNG chép câu ví dụ có sẵn trong từ điển.
- Dùng từ vựng và cấu trúc HSK5–HSK6 (vd 尽管…却、即使…也、何况、毕竟、难免、逐渐、陆续、果然、反而、因而、不得不、甚至、承担、坚持、犹豫、抱怨、意外、迫不及待地…) để câu có độ khó nhất định; tránh câu quá đơn giản kiểu HSK1–3.
- KHÔNG dùng văn ngôn/cổ ngữ (之乎者也、矣、焉、乃…), không viết giọng văn bản hành chính quá trang trọng; giọng văn tự nhiên như sách giáo khoa/báo chí đời thường.
- Dài 22–45 chữ Hán, 2–3 vế câu, ngữ cảnh có manh mối rõ ràng (nguyên nhân, kết quả, thái độ, sắc thái khen/chê) để người học suy luận được, nhưng KHÔNG giải thích lại định nghĩa của thành ngữ.
- Chỉ dùng chữ giản thể, đúng ngữ pháp, đúng sắc thái của thành ngữ.`;

interface SentOut {
  drag?: { hanzi: string; sentence: string; vi: string }[];
  tf?: { hanzi: string; sentence: string; correct: boolean; explanation_vi?: string; explanation_zh?: string }[];
}

async function askSentences(chunk: Idiom[], wantFalse: Set<string>): Promise<SentOut> {
  const list = chunk
    .map((i, k) => {
      const avoid = examplesOf(i).map((e) => e.zh).slice(0, 2).join(" / ");
      return `${k + 1}. ${i.hanzi} (${i.pinyin}) — ${i.meaning_vn || ""} | 释义: ${i.meaning_cn || ""}${avoid ? ` | KHÔNG được chép/biến tấu các câu đã có: ${avoid}` : ""} | Đúng/Sai: viết câu dùng ${wantFalse.has(i.hanzi) ? "SAI" : "ĐÚNG"}`;
    })
    .join("\n");
  return geminiJSON<SentOut>({
    temperature: 0.85,
    system: SENT_SYSTEM,
    prompt: `Danh sách thành ngữ:
${list}

Với MỖI thành ngữ, soạn:
A) "drag" (kéo thả thành ngữ vào chỗ trống): 1 câu tiếng Trung hoàn chỉnh dùng ĐÚNG thành ngữ, rồi thay đúng 1 chỗ thành ngữ bằng "${BLANK}" (câu không được chứa thành ngữ nữa). Ngữ cảnh mỗi câu phải đặc trưng tới mức trong danh sách trên chỉ có thành ngữ này điền vừa. "vi": bản dịch tiếng Việt tự nhiên của câu hoàn chỉnh.
B) "tf" (phán đoán đúng/sai): 1 câu tiếng Trung KHÁC câu A, CÓ CHỨA nguyên văn thành ngữ, theo đúng chỉ định "Đúng/Sai" ở trên:
   - ĐÚNG: dùng thành ngữ chuẩn nghĩa, chuẩn sắc thái → "correct": true.
   - SAI: câu vẫn trôi chảy, ngữ pháp đúng, nhưng dùng thành ngữ sai theo 1 kiểu tinh tế: sai nghĩa (hiểu theo nghĩa đen), sai sắc thái khen/chê, sai đối tượng (người/vật không hợp), hoặc mâu thuẫn với ngữ cảnh → "correct": false. Không được sai lộ liễu.
   "explanation_vi": 1–2 câu CHỈ bằng tiếng Việt giải thích vì sao đúng/sai (thành ngữ trích dẫn đặt trong ngoặc kép), rồi "Dịch câu: …". "explanation_zh": lời giải thích tương đương CHỈ bằng tiếng Trung giản thể.

Giữ nguyên chữ Hán của thành ngữ trong trường "hanzi". Chỉ trả về JSON:
{"drag":[{"hanzi":"","sentence":"","vi":""}],"tf":[{"hanzi":"","sentence":"","correct":true,"explanation_vi":"","explanation_zh":""}]}`,
  });
}

/** độ giống nhau theo cặp chữ (bigram) — để loại câu AI chép lại câu ví dụ trong kho */
function similarity(a: string, b: string) {
  const bg = (s: string) => {
    const c = chars(s);
    const set = new Set<string>();
    for (let k = 0; k < c.length - 1; k++) set.add(c[k] + c[k + 1]);
    return set;
  };
  const A = bg(a);
  const B = bg(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / Math.min(A.size, B.size);
}
const copiesDb = (i: Idiom, sentence: string) => examplesOf(i).some((e) => similarity(e.zh.replace(i.hanzi, ""), sentence.replace(BLANK, "").replace(i.hanzi, "")) > 0.55);
const hanCount = (s: string) => chars(s).length;
const ARCHAIC = /[乎矣焉哉耶兮]|之乎|者也/;

function validDrag(i: Idiom, d: NonNullable<SentOut["drag"]>[number] | undefined): d is NonNullable<SentOut["drag"]>[number] {
  if (!d || typeof d.sentence !== "string") return false;
  const s = d.sentence.trim();
  if (s.split(BLANK).length !== 2 || s.includes(i.hanzi)) return false;
  const n = hanCount(s);
  return n >= 14 && n <= 60 && !ARCHAIC.test(s) && !copiesDb(i, s);
}
function validTf(i: Idiom, t: NonNullable<SentOut["tf"]>[number] | undefined): t is NonNullable<SentOut["tf"]>[number] {
  if (!t || typeof t.sentence !== "string" || typeof t.correct !== "boolean") return false;
  const s = t.sentence.trim();
  if (!s.includes(i.hanzi)) return false;
  const n = hanCount(s) - hanCount(i.hanzi);
  return n >= 12 && n <= 60 && !ARCHAIC.test(s.replace(i.hanzi, "")) && !copiesDb(i, s);
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: string[] };
  if (!Array.isArray(ids) || !ids.length) return errorJson("Hãy chọn ít nhất 1 thành ngữ", 400);
  if (ids.length > MAX_IDIOMS) return errorJson(`Mỗi lần tạo bài tập tối đa ${MAX_IDIOMS} thành ngữ`, 400);
  const idioms = shuffle(await getIdiomsByIds(ids.slice(0, MAX_IDIOMS).map(String)));
  if (!idioms.length) return errorJson("Không tìm thấy thành ngữ", 404);

  // Gemini đôi khi trả sai kiểu -> chỉ dùng khi đúng là mảng
  const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
  const sentDrag = new Map<string, NonNullable<SentOut["drag"]>[number]>();
  const sentTf = new Map<string, NonNullable<SentOut["tf"]>[number]>();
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

Soạn bộ bài tập, MỖI thành ngữ đúng 1 câu cho MỖI dạng (2 dạng) (giữ nguyên chữ Hán của thành ngữ trong trường "hanzi"):
1) "fill" — Điền chữ Hán khuyết: "blanks" là [vị trí] (bắt đầu từ 0) của ĐÚNG 1 chữ mà học sinh DỄ VIẾT NHẦM nhất (có chữ đồng âm/gần hình hay bị viết sai, vd 口干舌燥 → 燥 hay nhầm 躁; 一见钟情 → 情 hay nhầm 青/清); "distractors" là 6 chữ Hán đơn DỄ NHẦM nhất với chữ đó: ưu tiên chữ đồng âm hoặc gần âm có bộ phận giống nhau (vd 燥: 躁 噪 澡 操 造 灶), KHÔNG trùng đáp án, KHÔNG có trong thành ngữ.
2) "desc" — Miêu tả để đoán thành ngữ: "description_zh" là 1 câu tiếng Trung ngắn gọn miêu tả ý nghĩa/tình huống/trạng thái mà thành ngữ diễn tả (KHÔNG được chứa thành ngữ hay để lộ quá 1 chữ của nó), ví dụ với 半信半疑: "听了对方的话，有些相信，又有些怀疑。"; "description_vi" là bản dịch tiếng Việt của câu miêu tả đó.

Chỉ trả về JSON:
{"fill":[{"hanzi":"","blanks":[0],"distractors":[""]}],"desc":[{"hanzi":"","description_zh":"","description_vi":""}]}`,
      });
    };
    // Đúng/Sai cân bằng: một nửa (ngẫu nhiên) số thành ngữ được yêu cầu viết câu dùng SAI
    const wantFalse = new Set(shuffle(idioms).slice(0, Math.floor(idioms.length / 2)).map((i) => i.hanzi));
    const sentTask = (async () => {
      const pick = (out: SentOut, list: Idiom[]) => {
        for (const i of list) {
          const d = arr<NonNullable<SentOut["drag"]>[number]>(out.drag).find((x) => x?.hanzi === i.hanzi && validDrag(i, x));
          const t = arr<NonNullable<SentOut["tf"]>[number]>(out.tf).find((x) => x?.hanzi === i.hanzi && validTf(i, x));
          if (d && !sentDrag.has(i.hanzi)) sentDrag.set(i.hanzi, d);
          if (t && !sentTf.has(i.hanzi)) sentTf.set(i.hanzi, t);
        }
      };
      const first = await Promise.allSettled(chunks.map((c) => askSentences(c, wantFalse)));
      first.forEach((r, k) => (r.status === "fulfilled" && r.value ? pick(r.value, chunks[k]) : r.status === "rejected" && console.error("Gemini câu bài tập lỗi (1 nhóm):", r.reason)));
      // câu nào AI viết chưa đạt (chép kho, cổ ngữ, sai định dạng…) -> soạn lại 1 lần cho riêng các thành ngữ đó
      const missing = idioms.filter((i) => !sentDrag.has(i.hanzi) || !sentTf.has(i.hanzi));
      if (missing.length) {
        const again: Idiom[][] = [];
        for (let k = 0; k < missing.length; k += AI_CHUNK) again.push(missing.slice(k, k + AI_CHUNK));
        const second = await Promise.allSettled(again.map((c) => askSentences(c, wantFalse)));
        second.forEach((r, k) => r.status === "fulfilled" && r.value && pick(r.value, again[k]));
      }
    })();
    const [res] = await Promise.all([Promise.allSettled(chunks.map(ask)), sentTask.catch((e) => console.error("Gemini câu bài tập lỗi:", e))]);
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
    if (sentDrag.size || sentTf.size) console.log(`[exercises] câu AI: kéo thả ${sentDrag.size}/${idioms.length}, đúng/sai ${sentTf.size}/${idioms.length}`);
  }

  let usedAi = 0;
  let usedLocal = 0;
  const fill: FillQ[] = [];
  const drag: DragQ[] = [];
  const tf: TfQ[] = [];
  const desc: DescQ[] = [];
  const aiFill = arr<NonNullable<AiOut["fill"]>[number]>(ai?.fill);
  const aiDesc = arr<NonNullable<AiOut["desc"]>[number]>(ai?.desc);
  idioms.forEach((i, k) => {
    const f = aiFill.find((x) => x?.hanzi === i.hanzi);
    fill.push(localFill(i, idioms, f?.blanks, f?.distractors));
    if (f) usedAi++;
    else usedLocal++;

    const d = sentDrag.get(i.hanzi);
    if (d) {
      drag.push({ id: `drag-${i.id}`, idiomId: String(i.id), hanzi: i.hanzi, sentence: d.sentence.trim(), vi: d.vi || "", meaning_vn: i.meaning_vn || "", meaning_cn: i.meaning_cn || "" });
      usedAi++;
    } else {
      drag.push(localDrag(i));
      usedLocal++;
    }

    const t = sentTf.get(i.hanzi);
    if (t) {
      const loc = localTf(i, idioms, k);
      tf.push({
        id: `tf-${i.id}`,
        idiomId: String(i.id),
        hanzi: i.hanzi,
        sentence: t.sentence.trim(),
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
