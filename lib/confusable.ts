import "server-only";
import { convert } from "pinyin-pro";
import POOL from "./charpool.json";

/**
 * Chữ Hán dễ nhầm cho bài "Điền chữ khuyết":
 * - Chọn chữ để đục là chữ có nhiều chữ ĐỒNG ÂM / GẦN ÂM nhất (dễ nhầm nhất), thay vì ngẫu nhiên.
 * - Đáp án nhiễu: đồng âm (cùng thanh trước) -> đồng âm khác thanh -> gần âm (z/zh, c/ch, s/sh, j/q/x, n/l, an/ang, en/eng, in/ing…).
 * Nguồn chữ: ~4000 chữ xuất hiện trong kho thành ngữ (lib/charpool.json: [chữ, "zao4/cao1", tần suất]).
 */

type Entry = { c: string; syl: string; tone: number; freq: number };

const bySyl = new Map<string, Entry[]>();
const byChar = new Map<string, Entry[]>();
for (const [c, reads, freq] of POOL as [string, string, number][]) {
  reads.split("/").forEach((r, k) => {
    const m = /^([a-zü]+?)(\d)?$/.exec(r);
    if (!m) return;
    const e: Entry = { c, syl: m[1], tone: Number(m[2] || 5), freq };
    // làm chữ nhiễu chỉ theo cách đọc chính (tránh cách đọc hiếm như 蛇 yí)
    if (k === 0) {
      if (!bySyl.has(e.syl)) bySyl.set(e.syl, []);
      bySyl.get(e.syl)!.push(e);
    }
    if (!byChar.has(c)) byChar.set(c, []);
    byChar.get(c)!.push(e);
  });
}
for (const list of bySyl.values()) list.sort((a, b) => b.freq - a.freq);

const INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s", "y", "w"];
const INI_GROUPS = [["z", "zh"], ["c", "ch"], ["s", "sh"], ["z", "c", "s"], ["zh", "ch", "sh"], ["j", "q", "x"], ["n", "l"], ["b", "p"], ["d", "t"], ["g", "k"], ["f", "h"], ["r", "l"]];
const FIN_GROUPS = [["an", "ang"], ["en", "eng"], ["in", "ing"], ["ian", "iang"], ["uan", "uang"], ["ong", "eng"], ["ao", "ou"]];

function split(syl: string): [string, string] {
  for (const i of INITIALS) if (syl.startsWith(i) && syl.length > i.length) return [i, syl.slice(i.length)];
  return ["", syl];
}

/** Các âm tiết gần âm (dễ nghe/viết nhầm) */
function nearSyllables(syl: string): string[] {
  const [ini, fin] = split(syl);
  const out = new Set<string>();
  for (const g of INI_GROUPS) if (g.includes(ini)) for (const x of g) if (x !== ini) out.add(x + fin);
  for (const g of FIN_GROUPS) if (g.includes(fin)) for (const x of g) if (x !== fin) out.add(ini + x);
  out.delete(syl);
  return [...out].filter((s) => bySyl.has(s));
}

/** Âm đọc (vd "zao4") của từng chữ trong thành ngữ, ưu tiên cột pinyin của kho */
export function readingsOf(hanzi: string[], pinyinText: string): (string | null)[] {
  const parts = (pinyinText || "")
    .trim()
    .split(/[\s\-·，,]+/)
    .filter(Boolean);
  if (parts.length === hanzi.length) {
    return parts.map((p) => {
      try {
        const n = convert(p.toLowerCase(), { format: "symbolToNum" }) as string;
        return n.replace(/u:/g, "ü").replace(/v/g, "ü");
      } catch {
        return null;
      }
    });
  }
  return hanzi.map((c) => {
    const e = byChar.get(c)?.[0];
    return e ? `${e.syl}${e.tone}` : null;
  });
}

function parse(r: string | null): { syl: string; tone: number } | null {
  if (!r) return null;
  const m = /^([a-zü]+?)(\d)?$/.exec(r);
  return m ? { syl: m[1], tone: Number(m[2] || 5) } : null;
}

// chữ hư/quá phổ biến: đục ít ý nghĩa -> trừ điểm
const FUNCTION_CHARS = new Set([..."不之一而其以为所无有如于者也乎矣焉哉兮与则乃"]);

/** Danh sách chữ dễ nhầm với `char` (đã xếp hạng), không gồm các chữ trong `exclude` */
export function confusablesFor(char: string, reading: string | null, exclude: Set<string>, limit = 8): string[] {
  const r = parse(reading) || (byChar.get(char)?.[0] ? { syl: byChar.get(char)![0].syl, tone: byChar.get(char)![0].tone } : null);
  if (!r) return [];
  const out: string[] = [];
  const ok = (e: Entry) => e.c !== char && !exclude.has(e.c) && !out.includes(e.c);
  const take = (list: Entry[], n: number) => {
    for (const e of list) {
      if (out.length >= limit || n <= 0) break;
      if (ok(e)) {
        out.push(e.c);
        n--;
      }
    }
  };
  // chữ thông dụng trước (tần suất >= 3 trong kho), chữ hiếm để cuối
  const common = (l: Entry[]) => [...l.filter((e) => e.freq >= 4), ...l.filter((e) => e.freq < 4)];
  const same = bySyl.get(r.syl) || [];
  const sameTone = common(same.filter((e) => e.tone === r.tone));
  const otherTone = common(same.filter((e) => e.tone !== r.tone));
  const near = common(
    nearSyllables(r.syl)
      .flatMap((s) => bySyl.get(s) || [])
      .sort((a, b) => Number(b.tone === r.tone) - Number(a.tone === r.tone) || b.freq - a.freq)
  );
  // trộn: đồng âm cùng thanh, đồng âm khác thanh, gần âm — rồi lấp đầy theo thứ tự ưu tiên
  take(sameTone, 3);
  take(otherTone, 2);
  take(near, 2);
  take(sameTone, limit);
  take(otherTone, limit);
  take(near, limit);
  return out;
}

/** Điểm "dễ nhầm" của 1 vị trí: số chữ đồng âm thật sự có trong kho (tối đa 8) */
function score(char: string, reading: string | null, exclude: Set<string>): number {
  const r = parse(reading);
  if (!r) return 0;
  const sameTone = (bySyl.get(r.syl) || []).filter((e) => e.c !== char && !exclude.has(e.c) && e.tone === r.tone).length;
  const sameSyl = (bySyl.get(r.syl) || []).filter((e) => e.c !== char && !exclude.has(e.c)).length;
  return Math.min(6, sameTone) * 2 + Math.min(6, sameSyl) - (FUNCTION_CHARS.has(char) ? 6 : 0);
}

/** Chọn vị trí chữ dễ nhầm nhất để đục (ngẫu nhiên nhẹ giữa các vị trí điểm cao ngang nhau) */
export function pickConfusableBlank(cs: string[], readings: (string | null)[]): number {
  const ex = new Set(cs);
  const scored = cs.map((c, k) => ({ k, s: score(c, readings[k], ex) + Math.random() * 1.5 }));
  scored.sort((a, b) => b.s - a.s);
  return scored[0]?.k ?? 0;
}
