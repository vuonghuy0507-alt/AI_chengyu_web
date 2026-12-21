import "server-only";
import { IS_DEMO } from "./env";
import { createClient } from "./supabase/server";
import { demoIdioms, demoSaved } from "./demo";
import { type Idiom, type IdiomLite } from "./types";
import { HAN_RE, pinyinKey } from "./pinyin";

/* ====================== TỰ NHẬN DIỆN TÊN CỘT ======================
 * Cột tiếng Việt thật là meaning_vi / story_vi (code nội bộ gọi là meaning_vn / story_vn).
 * Code tự dò 1 lần rồi nhớ lại, nên đổi tên cột cũng không làm hỏng web.
 * pinyin_key: cột sinh tự động (migration 003) để tìm pinyin không dấu / không khoảng trắng.
 */
type SB = Awaited<ReturnType<typeof createClient>>;
interface Cols {
  meaning: string;
  story: string;
  pinyinKey: boolean;
}
let colsCache: Cols | null = null;
async function hasCol(supabase: SB, c: string) {
  const { error } = await supabase.from("idioms").select(c).limit(1);
  return !error;
}
export async function idiomCols(supabase: SB): Promise<Cols> {
  if (colsCache) return colsCache;
  const [mVi, sVi, pk] = await Promise.all([hasCol(supabase, "meaning_vi"), hasCol(supabase, "story_vi"), hasCol(supabase, "pinyin_key")]);
  colsCache = { meaning: mVi ? "meaning_vi" : "meaning_vn", story: sVi ? "story_vi" : "story_vn", pinyinKey: pk };
  return colsCache;
}
async function vnCol(supabase: SB): Promise<string> {
  return (await idiomCols(supabase)).meaning;
}
async function liteCols(supabase: SB) {
  return `id, hanzi, pinyin, ${await vnCol(supabase)}, meaning_cn, hsk_level`;
}
/** Chuẩn hóa 1 dòng DB về kiểu Idiom dùng trong code (meaning_vn / story_vn) */
function norm<T extends object>(row: T): T & Idiom {
  const r = row as Record<string, unknown>;
  return {
    ...(row as T & Idiom),
    id: String(r.id),
    meaning_vn: (r.meaning_vn ?? r.meaning_vi ?? null) as string | null,
    story_vn: (r.story_vn ?? r.story_vi ?? null) as string | null,
  };
}
const normAll = <T extends object>(rows: T[] | null | undefined) => (rows || []).map(norm);
/** Chuẩn hóa dòng DB (meaning_vi/story_vi -> meaning_vn/story_vn) cho module khác dùng */
export const normIdioms = <T extends object>(rows: T[] | null | undefined) => normAll(rows);

/* ============================== NGƯỜI DÙNG ============================== */

export interface AppUser {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  created_at: string | null;
}

/**
 * Người dùng hiện tại.
 * - Mặc định dùng getClaims(): xác thực JWT ngay trong máy chủ (khoá công khai được cache),
 *   không phải gọi sang Supabase Auth ở mỗi request -> API nhanh hơn rõ rệt.
 * - full=true (trang hồ sơ cần ngày tham gia): gọi getUser() đầy đủ.
 */
export async function getUser(full = false): Promise<AppUser | null> {
  if (IS_DEMO) return { id: "demo-user", email: "demo@chengyu.app", name: "Bạn học", avatar_url: null, created_at: null };
  const supabase = await createClient();
  if (!full) {
    const { data, error } = await supabase.auth.getClaims();
    const c = data?.claims as { sub?: string; email?: string; user_metadata?: { display_name?: string; avatar_url?: string; full_name?: string } } | undefined;
    if (!error && c?.sub) {
      const email = c.email || "";
      const meta = c.user_metadata;
      return { id: c.sub, email, name: meta?.display_name || meta?.full_name || email.split("@")[0] || "Bạn", avatar_url: meta?.avatar_url || null, created_at: null };
    }
    if (!error) return null;
  }
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const email = data.user.email || "";
  const meta = data.user.user_metadata as { display_name?: string; avatar_url?: string; full_name?: string } | undefined;
  return {
    id: data.user.id,
    email,
    name: meta?.display_name || meta?.full_name || email.split("@")[0] || "Bạn",
    avatar_url: meta?.avatar_url || null,
    created_at: data.user.created_at || null,
  };
}

/* ============================== TÌM KIẾM ============================== */

function toLite(i: Idiom): IdiomLite {
  return { id: i.id, hanzi: i.hanzi, pinyin: i.pinyin, meaning_vn: i.meaning_vn, meaning_cn: i.meaning_cn, hsk_level: i.hsk_level };
}

/** Bỏ các ký tự làm hỏng cú pháp filter của PostgREST */
function clean(q: string) {
  return q.replace(/[,()*%\\"'`:_]/g, " ").replace(/\s+/g, " ").trim();
}
const hanChars = (s: string) => [...s].filter((c) => HAN_RE.test(c));

/** Số vị trí khớp giữa 2 chuỗi chữ Hán cùng độ dài (dùng xếp hạng tìm gần đúng) */
function samePos(a: string, b: string) {
  const x = [...a];
  const y = [...b];
  if (x.length !== y.length) return 0;
  return x.filter((c, i) => c === y[i]).length;
}

function rank<T extends IdiomLite>(rows: T[], q: string): T[] {
  const ql = q.toLowerCase();
  const key = pinyinKey(ql);
  const han = hanChars(q).join("");
  const score = (r: T) => {
    if (han) {
      if (r.hanzi === han) return 0;
      if (r.hanzi.startsWith(han)) return 1;
      if (r.hanzi.includes(han)) return 2;
      const sp = samePos(r.hanzi, han);
      if (sp) return 3 + ([...han].length - sp) * 0.5; // gõ sai 1–2 chữ
      if (hanChars(han).every((c) => r.hanzi.includes(c))) return 5;
      return 6;
    }
    const pk = pinyinKey(r.pinyin || "");
    if (key && pk === key) return 0;
    if (key && pk.startsWith(key)) return 1;
    if (key && pk.includes(key)) return 2;
    if ((r.meaning_vn || "").toLowerCase().includes(ql)) return 3;
    return 4;
  };
  return [...rows].sort((a, b) => score(a) - score(b));
}

/** Mẫu gõ sai 1–2 chữ: 画蛇添脚 -> _蛇添脚, 画_添脚, ... , 画蛇__ */
function fuzzyPatterns(han: string): string[] {
  const cs = [...han];
  const out = new Set<string>();
  for (let i = 0; i < cs.length; i++) {
    out.add(cs.map((c, k) => (k === i ? "_" : c)).join(""));
    if (cs.length >= 4)
      for (let j = i + 1; j < cs.length; j++) out.add(cs.map((c, k) => (k === i || k === j ? "_" : c)).join(""));
  }
  return [...out].slice(0, 28);
}

/**
 * Tìm trong KHO (không gọi AI):
 * - chữ Hán: chứa chuỗi; chứa đủ các chữ (không liền nhau); gõ sai 1–2 chữ (cùng độ dài)
 * - pinyin: có/không dấu, có/không khoảng trắng ("wang yang bu lao", "wangyangbulao")
 * - nghĩa tiếng Việt / tiếng Trung
 */
export async function searchIdioms(query: string, limit = 20): Promise<IdiomLite[]> {
  const q = clean(query);
  if (!q) return [];
  const han = hanChars(q).join("");
  const key = pinyinKey(q);

  if (IS_DEMO) {
    const all = demoIdioms();
    const rows = all.filter((i) => {
      if (han) {
        if (i.hanzi.includes(han) || (i.meaning_cn || "").includes(han)) return true;
        if (hanChars(han).length > 1 && hanChars(han).every((c) => i.hanzi.includes(c))) return true;
        const n = [...han].length;
        return n >= 3 && samePos(i.hanzi, han) >= n - (n >= 4 ? 2 : 1);
      }
      return (key && pinyinKey(i.pinyin).includes(key)) || (i.meaning_vn || "").toLowerCase().includes(q.toLowerCase());
    });
    return rank(rows.map(toLite), q).slice(0, limit);
  }

  const supabase = await createClient();
  const cols = await idiomCols(supabase);
  const select = await liteCols(supabase);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type QB = any;
  const run = async (build: (qb: QB) => QB, lim = 60) => {
    const qb: QB = supabase.from("idioms").select(select);
    const { data, error } = (await build(qb)) as { data: unknown; error: { message: string } | null };
    if (error) console.error("Lỗi tìm kiếm:", error.message);
    return normAll(((data as object[]) || []).slice(0, lim)) as IdiomLite[];
  };

  let rows: IdiomLite[] = [];
  if (han) {
    rows = await run((qb) => qb.or(`hanzi.ilike.%${han}%,meaning_cn.ilike.%${han}%`).limit(60));
    const n = [...han].length;
    // Chứa đủ các chữ (không cần liền nhau)
    if (rows.length < limit && n >= 2 && n <= 6) {
      rows = rows.concat(
        await run((qb) => {
          let x = qb;
          for (const c of new Set(hanChars(han))) x = x.ilike("hanzi", `%${c}%`);
          return x.limit(40);
        })
      );
    }
    // Gõ sai 1–2 chữ Hán
    if (rows.filter((r) => r.hanzi === han).length === 0 && n >= 3 && n <= 8) {
      const pats = fuzzyPatterns(han).map((p) => `hanzi.like.${p}`);
      rows = rows.concat(await run((qb) => qb.or(pats.join(",")).limit(40)));
    }
  } else {
    const filters = [`${cols.meaning}.ilike.%${q}%`];
    if (key.length >= 2) {
      if (cols.pinyinKey) filters.push(`pinyin_key.ilike.%${key}%`);
      else {
        // chưa chạy migration 003: so khớp pinyin có khoảng trắng, nguyên âm thay bằng ký tự đại diện
        filters.push(`pinyin.ilike.%${q}%`);
        if (/^[a-zü\s]+$/i.test(q)) filters.push(`pinyin.ilike.%${q.toLowerCase().replace(/[aeiouüv]/g, "_")}%`);
      }
    }
    rows = await run((qb) => qb.or(filters.join(",")).limit(60));
  }
  const seen = new Set<string>();
  rows = rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  return rank(rows, q).slice(0, limit);
}

/* ============================== LẤY DỮ LIỆU ============================== */

export async function getIdiom(id: string): Promise<Idiom | null> {
  if (IS_DEMO) return demoIdioms().find((i) => i.id === id) || null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("idioms").select("*").eq("id", id).maybeSingle();
  if (error) console.error("Lỗi lấy thành ngữ:", error.message);
  return data ? norm(data as object) : null;
}

export async function getIdiomsByIds(ids: string[]): Promise<Idiom[]> {
  if (!ids.length) return [];
  if (IS_DEMO) return demoIdioms().filter((i) => ids.includes(i.id));
  const supabase = await createClient();
  const { data, error } = await supabase.from("idioms").select("*").in("id", ids);
  if (error) console.error("Lỗi lấy danh sách:", error.message);
  return normAll(data as object[]);
}

export async function getIdiomsByHanzi(list: string[]): Promise<IdiomLite[]> {
  const uniq = [...new Set(list.map((s) => s.trim()).filter(Boolean))].slice(0, 30);
  if (!uniq.length) return [];
  if (IS_DEMO) return demoIdioms().filter((i) => uniq.includes(i.hanzi)).map(toLite);
  const supabase = await createClient();
  const { data, error } = await supabase.from("idioms").select(await liteCols(supabase)).in("hanzi", uniq);
  if (error) console.error("Lỗi lấy theo chữ Hán:", error.message);
  return normAll(data as object[]) as IdiomLite[];
}

/** Như getIdiomsByHanzi nhưng lấy đủ mọi cột (dùng cho Nâng tầm câu chữ) */
export async function getIdiomsByHanziFull(list: string[]): Promise<Idiom[]> {
  const uniq = [...new Set(list.map((s) => s.trim()).filter(Boolean))].slice(0, 80);
  if (!uniq.length) return [];
  if (IS_DEMO) return demoIdioms().filter((i) => uniq.includes(i.hanzi));
  const supabase = await createClient();
  const { data, error } = await supabase.from("idioms").select("*").in("hanzi", uniq);
  if (error) console.error("Lỗi lấy theo chữ Hán:", error.message);
  return normAll(data as object[]);
}

/** Lấy 1 thành ngữ ngẫu nhiên, ưu tiên thành ngữ đã có nghĩa tiếng Việt */
/** Thành ngữ ngẫu nhiên ưu tiên loại thông dụng (có bậc HSK) — dùng cho thông điệp may mắn */
export async function randomCommonIdiom(): Promise<Idiom | null> {
  if (IS_DEMO) return randomIdiom();
  const supabase = await createClient();
  const { count } = await supabase.from("idioms").select("id", { count: "exact", head: true }).not("hsk_level", "is", null);
  if (!count) return randomIdiom();
  const offset = Math.floor(Math.random() * count);
  const { data } = await supabase.from("idioms").select("*").not("hsk_level", "is", null).order("id").range(offset, offset);
  return data?.[0] ? norm(data[0] as object) : randomIdiom();
}

export async function randomIdiom(): Promise<Idiom | null> {
  if (IS_DEMO) {
    const all = demoIdioms();
    return all[Math.floor(Math.random() * all.length)];
  }
  const supabase = await createClient();
  const vn = await vnCol(supabase);
  const tryPick = async (onlyVn: boolean) => {
    let countQ = supabase.from("idioms").select("id", { count: "exact", head: true });
    if (onlyVn) countQ = countQ.not(vn, "is", null);
    const { count } = await countQ;
    if (!count) return null;
    const offset = Math.floor(Math.random() * count);
    let q = supabase.from("idioms").select("*");
    if (onlyVn) q = q.not(vn, "is", null);
    const { data } = await q.range(offset, offset);
    return data?.[0] ? norm(data[0] as object) : null;
  };
  return (await tryPick(true)) || (await tryPick(false));
}

/* ============================== ĐÃ LƯU (FLASHCARD) ============================== */

export async function getSavedIds(userId: string): Promise<string[]> {
  if (IS_DEMO) return [...demoSaved()];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("saved_idioms")
    .select("idiom_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Lỗi lấy saved_idioms:", error.message);
    return [];
  }
  return (data || []).map((r: { idiom_id: string }) => String(r.idiom_id));
}

export async function listSaved(userId: string): Promise<Idiom[]> {
  const ids = await getSavedIds(userId);
  const rows = await getIdiomsByIds(ids);
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (order.get(String(a.id)) ?? 0) - (order.get(String(b.id)) ?? 0));
}

export async function setSaved(userId: string, idiomId: string, save: boolean): Promise<void> {
  if (IS_DEMO) {
    if (save) demoSaved().add(idiomId);
    else demoSaved().delete(idiomId);
    return;
  }
  const supabase = await createClient();
  if (save) {
    const { data: existing } = await supabase
      .from("saved_idioms")
      .select("id")
      .eq("user_id", userId)
      .eq("idiom_id", idiomId)
      .maybeSingle();
    if (existing) return;
    const { error } = await supabase.from("saved_idioms").insert({ user_id: userId, idiom_id: idiomId });
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("saved_idioms").delete().eq("user_id", userId).eq("idiom_id", idiomId);
    if (error) throw new Error(error.message);
  }
}

/* ============================== BÁO LỖI ============================== */

export async function addFeedback(userId: string, idiomId: string | null, content: string): Promise<void> {
  if (IS_DEMO) return;
  const supabase = await createClient();
  const { error } = await supabase.from("feedback").insert({ user_id: userId, idiom_id: idiomId, content });
  if (error) throw new Error(error.message);
}

/** Nhiều thành ngữ ngẫu nhiên (1 lần đếm + n truy vấn song song), ưu tiên có nghĩa tiếng Việt */
/** PRNG có hạt giống (để "ngẫu nhiên theo ngày" ra cùng một kết quả cả ngày) */
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** n thành ngữ ngẫu nhiên; truyền `seed` (vd ngày "2026-12-19") để cố định kết quả theo hạt giống */
export async function randomIdioms(n: number, seed?: string): Promise<Idiom[]> {
  const rnd = seed ? seeded(seed) : Math.random;
  if (IS_DEMO) {
    const all = [...demoIdioms()];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all.slice(0, n);
  }
  const supabase = await createClient();
  const vn = await vnCol(supabase);
  const { count } = await supabase.from("idioms").select("id", { count: "exact", head: true }).not(vn, "is", null);
  if (!count) return [];
  const offsets = new Set<number>();
  while (offsets.size < Math.min(n, count)) offsets.add(Math.floor(rnd() * count));
  const rows = await Promise.all(
    [...offsets].map(async (o) => {
      // order theo id để cùng offset luôn ra cùng một dòng
      const { data } = await supabase.from("idioms").select("*").not(vn, "is", null).order("id").range(o, o);
      return data?.[0] ? norm(data[0] as object) : null;
    })
  );
  return rows.filter((r): r is Idiom => !!r);
}
