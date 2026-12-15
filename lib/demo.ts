import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import type { Idiom } from "./types";

// Dữ liệu demo (chỉ dùng khi CHƯA cấu hình Supabase): 50 thành ngữ trong data/idioms.csv
const g = globalThis as unknown as { __demoIdioms?: Idiom[]; __demoSaved?: Set<string> };

export function demoIdioms(): Idiom[] {
  if (!g.__demoIdioms) {
    const raw = readFileSync(join(process.cwd(), "data", "idioms.csv"), "utf8");
    const rows = parse(raw, { columns: true, skip_empty_lines: true }) as Record<string, string>[];
    g.__demoIdioms = rows.map((r, i) => ({
      id: `demo-${i + 1}`,
      hanzi: r.hanzi,
      pinyin: r.pinyin,
      hsk_level: r.hsk_level || null,
      meaning_cn: r.meaning_cn || null,
      meaning_vn: r.meaning_vi || r.meaning_vn || null,
      char_breakdown: r.char_breakdown || null,
      origin: r.origin || null,
      story_cn: r.story_cn || null,
      story_vn: r.story_vi || r.story_vn || null,
      example_hanzi: r.example_hanzi || null,
      example_vi: r.example_vi || null,
      synonyms: r.synonyms || null,
      antonyms: r.antonyms || null,
      confusables: r.confusables || null,
    }));
  }
  return g.__demoIdioms;
}

export function demoSaved(): Set<string> {
  if (!g.__demoSaved) g.__demoSaved = new Set(["demo-1", "demo-2", "demo-3", "demo-4"]);
  return g.__demoSaved;
}
