import "server-only";
import { readJson, writeJson } from "./store";

/** Lịch sử tra cứu: mỗi người một file; mỗi mục TỰ XÓA sau 7 ngày kể từ lần tra gần nhất */
export interface HistoryItem {
  id: string;
  hanzi: string;
  pinyin: string;
  at: string;
}
const KEEP_MS = 7 * 24 * 3600 * 1000;
const MAX = 50;
const path = (uid: string) => `users/${uid}/history.json`;
const fresh = (xs: HistoryItem[]) => xs.filter((x) => Date.now() - new Date(x.at).getTime() < KEEP_MS);

export async function getHistory(uid: string): Promise<HistoryItem[]> {
  const all = await readJson<HistoryItem[]>(path(uid), []);
  const keep = fresh(all);
  if (keep.length !== all.length) await writeJson(path(uid), keep).catch(() => {});
  return keep;
}

export async function addHistory(uid: string, it: Omit<HistoryItem, "at">) {
  const list = fresh(await readJson<HistoryItem[]>(path(uid), [])).filter((x) => x.id !== it.id);
  list.unshift({ ...it, at: new Date().toISOString() });
  await writeJson(path(uid), list.slice(0, MAX));
}

export async function removeHistory(uid: string, id: string) {
  const list = fresh(await readJson<HistoryItem[]>(path(uid), [])).filter((x) => x.id !== id);
  await writeJson(path(uid), list);
}

export async function clearHistory(uid: string) {
  await writeJson(path(uid), []);
}
