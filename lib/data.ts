import "server-only";
import { IS_DEMO } from "./env";
import { createClient } from "./supabase/server";
import { demoIdioms, demoSaved } from "./demo";
import { LITE_COLUMNS, type Idiom, type IdiomLite } from "./types";
import { HAN_RE, stripTones } from "./pinyin";

/* ============================== NGƯỜI DÙNG ============================== */

export interface AppUser {
  id: string;
  email: string;
  name: string;
}

export async function getUser(): Promise<AppUser | null> {
  if (IS_DEMO) return { id: "demo-user", email: "demo@chengyu.app", name: "Bạn học" };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const email = data.user.email || "";
  const meta = data.user.user_metadata as { display_name?: string } | undefined;
  return { id: data.user.id, email, name: meta?.display_name || email.split("@")[0] || "Bạn" };
}

/* ============================== TÌM KIẾM ============================== */

function toLite(i: Idiom): IdiomLite {
  return { id: i.id, hanzi: i.hanzi, pinyin: i.pinyin, meaning_vn: i.meaning_vn, meaning_cn: i.meaning_cn, hsk_level: i.hsk_level };
}

/** Bỏ các ký tự làm hỏng cú pháp filter của PostgREST */
function clean(q: string) {
  return q.replace(/[,()*%\\"'`:]/g, " ").replace(/\s+/g, " ").trim();
}

function rank<T extends IdiomLite>(rows: T[], q: string): T[] {
  const ql = q.toLowerCase();
  const plain = stripTones(ql).replace(/\s+/g, "");
  const score = (r: T) => {
    if (r.hanzi === q) return 0;
    if (r.hanzi.startsWith(q)) return 1;
    const py = stripTones((r.pinyin || "").toLowerCase()).replace(/\s+/g, "");
    if (py === plain) return 0.5;
    if (py.startsWith(plain)) return 1.5;
    if (r.hanzi.includes(q)) return 2;
    if (r.meaning_vn) return 3;
    return 4;
  };
  return [...rows].sort((a, b) => score(a) - score(b));
}

export async function searchIdioms(query: string, limit = 20): Promise<IdiomLite[]> {
  const q = clean(query);
  if (!q) return [];

  if (IS_DEMO) {
    const ql = stripTones(q.toLowerCase()).replace(/\s+/g, "");
    const rows = demoIdioms().filter(
      (i) =>
        i.hanzi.includes(q) ||
        stripTones(i.pinyin.toLowerCase()).replace(/\s+/g, "").includes(ql) ||
        (i.meaning_vn || "").toLowerCase().includes(q.toLowerCase()) ||
        (i.meaning_cn || "").includes(q)
    );
    return rank(rows.map(toLite), q).slice(0, limit);
  }

  const supabase = await createClient();
  const filters: string[] = [];
  if (HAN_RE.test(q)) {
    filters.push(`hanzi.ilike.%${q}%`, `meaning_cn.ilike.%${q}%`);
  } else {
    filters.push(`pinyin.ilike.%${q}%`, `meaning_vn.ilike.%${q}%`);
    // Pinyin gõ không dấu: "hua she" -> khớp "huà shé" (mỗi nguyên âm thay bằng ký tự đại diện _)
    if (/^[a-zü\s]+$/i.test(q)) {
      filters.push(`pinyin.ilike.%${q.toLowerCase().replace(/[aeiouüv]/g, "_")}%`);
    }
  }
  const { data, error } = await supabase
    .from("idioms")
    .select(LITE_COLUMNS)
    .or(filters.join(","))
    .limit(60);
  if (error) {
    console.error("Lỗi tìm kiếm:", error.message);
    return [];
  }
  return rank((data || []) as IdiomLite[], q).slice(0, limit);
}

/* ============================== LẤY DỮ LIỆU ============================== */

export async function getIdiom(id: string): Promise<Idiom | null> {
  if (IS_DEMO) return demoIdioms().find((i) => i.id === id) || null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("idioms").select("*").eq("id", id).maybeSingle();
  if (error) console.error("Lỗi lấy thành ngữ:", error.message);
  return (data as Idiom) || null;
}

export async function getIdiomsByIds(ids: string[]): Promise<Idiom[]> {
  if (!ids.length) return [];
  if (IS_DEMO) return demoIdioms().filter((i) => ids.includes(i.id));
  const supabase = await createClient();
  const { data, error } = await supabase.from("idioms").select("*").in("id", ids);
  if (error) console.error("Lỗi lấy danh sách:", error.message);
  return (data as Idiom[]) || [];
}

export async function getIdiomsByHanzi(list: string[]): Promise<IdiomLite[]> {
  const uniq = [...new Set(list.map((s) => s.trim()).filter(Boolean))].slice(0, 30);
  if (!uniq.length) return [];
  if (IS_DEMO) return demoIdioms().filter((i) => uniq.includes(i.hanzi)).map(toLite);
  const supabase = await createClient();
  const { data } = await supabase.from("idioms").select(LITE_COLUMNS).in("hanzi", uniq);
  return (data as IdiomLite[]) || [];
}

/** Lấy 1 thành ngữ ngẫu nhiên, ưu tiên thành ngữ đã có nghĩa tiếng Việt */
export async function randomIdiom(): Promise<Idiom | null> {
  if (IS_DEMO) {
    const all = demoIdioms();
    return all[Math.floor(Math.random() * all.length)];
  }
  const supabase = await createClient();
  const tryPick = async (onlyVn: boolean) => {
    let countQ = supabase.from("idioms").select("id", { count: "exact", head: true });
    if (onlyVn) countQ = countQ.not("meaning_vn", "is", null);
    const { count } = await countQ;
    if (!count) return null;
    const offset = Math.floor(Math.random() * count);
    let q = supabase.from("idioms").select("*");
    if (onlyVn) q = q.not("meaning_vn", "is", null);
    const { data } = await q.range(offset, offset);
    return (data?.[0] as Idiom) || null;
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
