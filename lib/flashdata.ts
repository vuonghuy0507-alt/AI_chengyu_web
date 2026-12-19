import "server-only";
import { createClient } from "@/lib/supabase/server";
import { IS_DEMO } from "./env";
import { demoIdioms } from "./demo";
import { getIdiomsByHanziFull, getIdiomsByIds, getSavedIds, normIdioms, setSaved } from "./data";
import { geminiJSON, hasGemini } from "./gemini";
import { readJson, writeJson } from "./store";
import type { Idiom } from "./types";

/* ============================== 1. THẺ THEO BẬC HSK ============================== */

export const HSK_LEVELS = ["1", "2", "3", "4", "5", "6", "7-9"] as const;
export type HskLevel = (typeof HSK_LEVELS)[number];

/** Các cách ghi bậc HSK có thể có trong cột hsk_level */
function hskValues(level: HskLevel): string[] {
  const nums = level === "7-9" ? ["7", "8", "9", "7-9"] : [level];
  return nums.flatMap((n) => [n, `HSK${n}`, `HSK ${n}`, `hsk${n}`, `hsk ${n}`]);
}
/** Nếu cột hsk_level là kiểu số thì chỉ dùng giá trị số */
let numericHsk = false;
const valuesFor = (l: HskLevel) => (numericHsk ? hskValues(l).filter((v) => /^\d+$/.test(v)) : hskValues(l));
const isTypeErr = (m?: string) => !!m && /invalid input syntax|operator does not exist/i.test(m);
function matchHsk(v: unknown, level: HskLevel) {
  return hskValues(level).includes(String(v ?? "").trim());
}

const hskCountCache = new Map<HskLevel, { n: number; at: number }>();

export async function hskCounts(): Promise<Record<string, number>> {
  if (IS_DEMO) {
    const all = demoIdioms();
    return Object.fromEntries(HSK_LEVELS.map((l) => [l, all.filter((i) => matchHsk(i.hsk_level, l)).length]));
  }
  const supabase = await createClient();
  const out: Record<string, number> = {};
  await Promise.all(
    HSK_LEVELS.map(async (l) => {
      const hit = hskCountCache.get(l);
      if (hit && Date.now() - hit.at < 3600_000) return void (out[l] = hit.n);
      let { count, error } = await supabase.from("idioms").select("id", { count: "exact", head: true }).in("hsk_level", valuesFor(l));
      if (error && isTypeErr(error.message) && !numericHsk) {
        numericHsk = true;
        ({ count, error } = await supabase.from("idioms").select("id", { count: "exact", head: true }).in("hsk_level", valuesFor(l)));
      }
      const n = error ? 0 : count || 0;
      hskCountCache.set(l, { n, at: Date.now() });
      out[l] = n;
    })
  );
  return out;
}

export async function hskPage(level: HskLevel, page: number, size = 24): Promise<{ items: Idiom[]; total: number }> {
  if (IS_DEMO) {
    const all = demoIdioms().filter((i) => matchHsk(i.hsk_level, level));
    return { items: all.slice(page * size, page * size + size), total: all.length };
  }
  const supabase = await createClient();
  const run = () =>
    supabase
      .from("idioms")
      .select("*", { count: "exact" })
      .in("hsk_level", valuesFor(level))
      .order("hanzi", { ascending: true })
      .range(page * size, page * size + size - 1);
  let { data, error, count } = await run();
  if (error && isTypeErr(error.message) && !numericHsk) {
    numericHsk = true;
    ({ data, error, count } = await run());
  }
  if (error) console.error("[hsk]", error.message);
  // chuẩn hóa tên cột (DB dùng meaning_vi / story_vi) -> flashcard đọc được nghĩa & câu chuyện tiếng Việt
  return { items: normIdioms(data as object[]), total: count || 0 };
}

/* ============================== 2. THẺ THEO CHỦ ĐỀ (AI) ============================== */

export const SAMPLE_TOPICS = [
  { slug: "nature", vi: "Thiên nhiên", zh: "自然" },
  { slug: "behavior", vi: "Hành vi con người", zh: "人的行为" },
  { slug: "wisdom", vi: "Đạo lý sống", zh: "人生哲理" },
  { slug: "study", vi: "Học tập & chăm chỉ", zh: "学习与勤奋" },
  { slug: "family", vi: "Tình thân & tình bạn", zh: "亲情与友情" },
  { slug: "strategy", vi: "Mưu lược & ứng xử", zh: "谋略与处世" },
] as const;

/**
 * AI chọn thành ngữ hợp chủ đề, nhưng CHỈ giữ những câu có sẵn trong kho (theo lựa chọn của nhóm).
 * Thiếu thì hỏi thêm (tối đa 3 vòng, loại trừ các câu đã có).
 */
export async function pickTopicIdioms(topic: string, count: number): Promise<Idiom[]> {
  const want = Math.max(4, Math.min(30, Math.round(count)));
  if (IS_DEMO || !hasGemini()) {
    const words = topic.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    const all = demoIdioms();
    const scored = all
      .map((i) => ({ i, s: words.reduce((n, w) => n + (`${i.meaning_vn} ${i.meaning_cn}`.toLowerCase().includes(w) ? 1 : 0), 0) }))
      .sort((a, b) => b.s - a.s || Math.random() - 0.5);
    return scored.slice(0, want).map((x) => x.i);
  }
  const found = new Map<string, Idiom>();
  const tried = new Set<string>();
  for (let round = 0; round < 3 && found.size < want; round++) {
    const need = want - found.size;
    const res = await geminiJSON<{ idioms: string[] }>({
      temperature: 0.4,
      system:
        "Bạn là giáo viên tiếng Trung cho học sinh Việt Nam. Chỉ trả về JSON {\"idioms\": [\"...\"]}. Mỗi phần tử là MỘT thành ngữ (成语) tiếng Trung GIẢN THỂ có thật, phổ biến, viết đúng chữ, không kèm giải thích.",
      prompt: `Chủ đề: "${topic}".\nHãy liệt kê ${Math.min(60, need * 3)} thành ngữ 成语 thật sự gắn với chủ đề này (ưu tiên câu thông dụng, có trong từ điển).${
        tried.size ? `\nKHÔNG lặp lại: ${[...tried].join("、")}` : ""
      }`,
    }).catch(() => ({ idioms: [] as string[] }));
    const list = (res.idioms || []).map((s) => String(s).replace(/[^\u3400-\u9fff，]/g, "")).filter((s) => s.length >= 3 && !tried.has(s));
    list.forEach((s) => tried.add(s));
    if (!list.length) break;
    const rows = await getIdiomsByHanziFull(list);
    for (const r of rows) if (found.size < want && !found.has(r.hanzi)) found.set(r.hanzi, r);
  }
  return [...found.values()];
}

/** Bộ chủ đề mẫu: AI tạo một lần rồi lưu đệm dùng chung cho mọi người */
export async function sampleTopicDeck(slug: string): Promise<Idiom[]> {
  const t = SAMPLE_TOPICS.find((x) => x.slug === slug);
  if (!t) return [];
  const path = `shared/topics/${slug}.json`;
  const cached = await readJson<{ ids: string[] } | null>(path, null);
  if (cached?.ids?.length) {
    const rows = await getIdiomsByIds(cached.ids);
    if (rows.length >= Math.min(8, cached.ids.length)) return rows;
  }
  const rows = await pickTopicIdioms(`${t.vi} (${t.zh})`, 20);
  if (rows.length && !IS_DEMO) await writeJson(path, { ids: rows.map((r) => String(r.id)), at: new Date().toISOString() }).catch(() => {});
  return rows;
}

/* ============================== 3. BỘ THẺ CỦA BẠN ============================== */

export interface Deck {
  id: string;
  name: string;
  /** bộ mặc định chứa các thẻ đã lưu từ trước khi có tính năng chia bộ */
  isDefault?: boolean;
  topic?: string;
  ids: string[];
  created_at: string;
}
interface DeckFile {
  decks: Deck[];
  migrated: boolean;
}

const deckPath = (uid: string) => `users/${uid}/decks.json`;
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

async function loadDecks(uid: string): Promise<DeckFile> {
  const f = await readJson<DeckFile>(deckPath(uid), { decks: [], migrated: false });
  if (!f.migrated) {
    // lần đầu: đưa các thẻ đã lưu trước đây vào "Bộ thẻ chung"
    const saved = await getSavedIds(uid);
    f.decks.unshift({ id: "default", name: "", isDefault: true, ids: saved, created_at: new Date().toISOString() });
    f.migrated = true;
    await writeJson(deckPath(uid), f);
  }
  if (!f.decks.some((d) => d.isDefault)) f.decks.unshift({ id: "default", name: "", isDefault: true, ids: [], created_at: new Date().toISOString() });
  return f;
}

export async function listDecks(uid: string) {
  const f = await loadDecks(uid);
  return f.decks.map((d) => ({ id: d.id, name: d.name, isDefault: !!d.isDefault, topic: d.topic, count: d.ids.length, created_at: d.created_at }));
}

export async function deckItems(uid: string, deckId: string): Promise<Idiom[]> {
  const f = await loadDecks(uid);
  const d = f.decks.find((x) => x.id === deckId);
  if (!d) return [];
  const rows = await getIdiomsByIds(d.ids);
  const order = new Map(d.ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (order.get(String(a.id)) ?? 0) - (order.get(String(b.id)) ?? 0));
}

/** Các bộ đang chứa thành ngữ này (để hiện dấu tick trong hộp "lưu vào bộ nào") */
export async function decksOf(uid: string, idiomId: string) {
  const f = await loadDecks(uid);
  return f.decks.filter((d) => d.ids.includes(idiomId)).map((d) => d.id);
}

export async function createDeck(uid: string, name: string, ids: string[] = [], topic?: string) {
  const f = await loadDecks(uid);
  const clean = name.trim().slice(0, 60) || "Bộ thẻ mới";
  const d: Deck = { id: newId(), name: clean, ids: [...new Set(ids)], topic, created_at: new Date().toISOString() };
  f.decks.push(d);
  await writeJson(deckPath(uid), f);
  for (const id of d.ids) await setSaved(uid, id, true).catch(() => {});
  return d;
}

export async function renameDeck(uid: string, deckId: string, name: string) {
  const f = await loadDecks(uid);
  const d = f.decks.find((x) => x.id === deckId);
  if (!d || d.isDefault) return;
  d.name = name.trim().slice(0, 60) || d.name;
  await writeJson(deckPath(uid), f);
}

export async function deleteDeck(uid: string, deckId: string) {
  const f = await loadDecks(uid);
  const d = f.decks.find((x) => x.id === deckId);
  if (!d || d.isDefault) return;
  f.decks = f.decks.filter((x) => x.id !== deckId);
  await writeJson(deckPath(uid), f);
  await syncSaved(uid, f, d.ids);
}

/** Thêm / bỏ một thành ngữ khỏi một bộ; bảng saved_idioms luôn = hợp của mọi bộ */
export async function setInDeck(uid: string, deckId: string, idiomId: string, on: boolean) {
  const f = await loadDecks(uid);
  const d = f.decks.find((x) => x.id === deckId);
  if (!d) throw new Error("deck");
  if (on && !d.ids.includes(idiomId)) d.ids.unshift(idiomId);
  if (!on) d.ids = d.ids.filter((x) => x !== idiomId);
  await writeJson(deckPath(uid), f);
  if (on) await setSaved(uid, idiomId, true);
  else await syncSaved(uid, f, [idiomId]);
}

/** Thêm / bỏ nhiều thành ngữ cùng lúc (nút "Chọn toàn bộ" ở trang Thẻ ôn tập) */
export async function setManyInDeck(uid: string, deckId: string, idiomIds: string[], on: boolean) {
  const f = await loadDecks(uid);
  const d = f.decks.find((x) => x.id === deckId);
  if (!d) throw new Error("deck");
  const ids = [...new Set(idiomIds.map(String))];
  if (on) {
    const add = ids.filter((x) => !d.ids.includes(x));
    d.ids = [...add, ...d.ids];
    await writeJson(deckPath(uid), f);
    for (const id of add) await setSaved(uid, id, true).catch(() => {});
    return add.length;
  }
  d.ids = d.ids.filter((x) => !ids.includes(x));
  await writeJson(deckPath(uid), f);
  await syncSaved(uid, f, ids);
  return ids.length;
}

/** Mọi thành ngữ đã lưu (hợp của các bộ) — để đánh dấu "Đã lưu" */
export async function savedIdsOf(uid: string) {
  const f = await loadDecks(uid);
  return [...new Set(f.decks.flatMap((d) => d.ids))];
}

/** Bỏ hẳn khỏi mọi bộ (nút xóa thẻ) */
export async function removeEverywhere(uid: string, idiomId: string) {
  const f = await loadDecks(uid);
  f.decks.forEach((d) => (d.ids = d.ids.filter((x) => x !== idiomId)));
  await writeJson(deckPath(uid), f);
  await setSaved(uid, idiomId, false);
}

/** Lưu nhanh (nút lưu cũ, không chọn bộ) -> vào bộ mặc định */
export async function addToDefault(uid: string, idiomId: string) {
  await setInDeck(uid, "default", idiomId, true);
}

async function syncSaved(uid: string, f: DeckFile, ids: string[]) {
  for (const id of ids) if (!f.decks.some((d) => d.ids.includes(id))) await setSaved(uid, id, false).catch(() => {});
}
