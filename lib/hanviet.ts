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

function lookup(char: string, numbered: string): string {
  const tries = [char, toTraditional(char)];
  for (const c of tries) {
    try {
      const r = getHanviet(c, [numbered]);
      if (r && r !== "_") return r;
    } catch {
      /* bỏ qua */
    }
  }
  return "";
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
