import "server-only";
import { getHanviet } from "hanviet-pinyin-words";
import * as OpenCC from "opencc-js";
import { pinyin as toPinyin } from "pinyin-pro";
import type { CharInfo } from "./types";
import { HAN_RE, splitPinyin, syllableToNumbered } from "./pinyin";

// Nguồn dữ liệu Hán Việt mở: hanviet-pinyin-words (MIT, dữ liệu ph0ngp/hanviet-pinyin-wordlist).
// Dữ liệu chủ yếu theo chữ phồn thể nên đổi giản thể -> phồn thể bằng OpenCC trước khi tra.
let s2t: ((s: string) => string) | null = null;
export function toTraditional(s: string) {
  if (!s2t) s2t = OpenCC.Converter({ from: "cn", to: "tw" });
  return s2t(s);
}

/* Âm Hán Việt bổ sung cho chữ mà bộ dữ liệu mở không có (AI tra 1 lần rồi lưu dùng chung) */
const EXTRA = new Map<string, string>();
let extraLoaded = false;

function lookup(char: string, numbered: string): string {
  const extra = EXTRA.get(char);
  const tries = [char, toTraditional(char)];
  for (const c of tries) {
    try {
      const r = getHanviet(c, [numbered]);
      if (r && r !== "_") return r;
    } catch {
      /* bỏ qua */
    }
  }
  return extra || "";
}

/**
 * Bảo đảm âm Hán Việt KHÔNG rỗng: tìm các chữ chưa tra được trong danh sách thành ngữ,
 * hỏi AI một lần (theo pinyin trong ngữ cảnh), kiểm tra hợp lệ rồi lưu vào kho dùng chung.
 */
export async function ensureHanviet(list: { hanzi: string; pinyin?: string | null }[]): Promise<void> {
  try {
    const { readJson, writeJson } = await import("./store");
    if (!extraLoaded) {
      const saved = await readJson<Record<string, string>>("shared/hanviet-extra.json", {});
      for (const [k, v] of Object.entries(saved)) EXTRA.set(k, v);
      extraLoaded = true;
    }
    const missing = new Map<string, string>(); // chữ -> pinyin trong ngữ cảnh
    for (const it of list.slice(0, 60)) {
      for (const c of analyzeChars(it.hanzi, it.pinyin ?? null)) if (!c.hanviet && !missing.has(c.char)) missing.set(c.char, c.pinyin);
    }
    if (!missing.size) return;
    const { geminiJSON, hasGemini } = await import("./gemini");
    if (!hasGemini()) return;
    const ask = geminiJSON<Record<string, string>>({
      temperature: 0,
      system:
        "Bạn là chuyên gia âm Hán Việt. Với mỗi chữ Hán (kèm pinyin theo ngữ cảnh), trả về ÂM HÁN VIỆT CHUẨN theo từ điển Hán Việt (Thiều Chửu / Đào Duy Anh), viết thường, một âm, chỉ chữ Quốc ngữ. Trả JSON {\"chữ\": \"âm\"}.",
      prompt: [...missing.entries()].map(([c, py]) => `${c} (${py})`).join("\n"),
    });
    const res = await Promise.race([ask, new Promise<Record<string, string>>((r) => setTimeout(() => r({}), 8000))]);
    let added = 0;
    for (const [c, v] of Object.entries(res || {})) {
      const hv = String(v || "").trim().toLowerCase();
      if (missing.has(c) && /^[a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]{1,8}$/.test(hv)) {
        EXTRA.set(c, hv);
        added++;
      }
    }
    if (added) await writeJson("shared/hanviet-extra.json", Object.fromEntries(EXTRA)).catch(() => {});
  } catch (e) {
    console.warn("[hanviet] bổ sung lỗi:", (e as Error).message);
  }
}

/** Phân tích từng chữ trong thành ngữ: chữ, pinyin, âm Hán Việt */
export function analyzeChars(hanzi: string, pinyinText: string | null): CharInfo[] {
  const chars = [...hanzi].filter((c) => HAN_RE.test(c));
  let syls = splitPinyin(pinyinText);
  if (syls.length !== chars.length) {
    syls = toPinyin(chars.join(""), { type: "array" });
  }
  return chars.map((char, i) => {
    const py = syls[i] || "";
    return { char, pinyin: py, hanviet: lookup(char, syllableToNumbered(py)) };
  });
}

/** Âm Hán Việt cả cụm (lấy âm đầu tiên của mỗi chữ) */
export function hanvietOf(hanzi: string, pinyinText: string | null): string {
  return analyzeChars(hanzi, pinyinText)
    .map((c) => (c.hanviet ? c.hanviet.split(",")[0].trim() : "_"))
    .join(" ");
}

/** Pinyin cho câu ví dụ */
export function sentencePinyin(text: string): string {
  try {
    return toPinyin(text, { nonZh: "consecutive" })
      .replace(/\s*([，。！？；：、,.!?;:”“"）)])\s*/g, "$1 ")
      .replace(/([（(“"])\s+/g, "$1")
      .trim();
  } catch {
    return "";
  }
}

export interface Example {
  zh: string;
  py: string;
  vi: string;
}

export function buildExamples(hanziField: string | null, viField: string | null, idiom: string): Example[] {
  const split = (s: string | null) =>
    (s || "")
      .split(/\||\n/)
      .map((x) => x.trim())
      .filter((x) => x && x !== "无");
  const zh = split(hanziField);
  const vi = split(viField);
  return zh.slice(0, 5).map((z, i) => {
    const clean = z.replace(/[～~]/g, idiom).replace(/★/g, " — ");
    return { zh: clean, py: sentencePinyin(clean.split(" — ")[0]), vi: vi[i] || "" };
  });
}
