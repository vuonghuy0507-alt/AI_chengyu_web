const TONE_MAP: Record<string, [string, number]> = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["v", 1], ǘ: ["v", 2], ǚ: ["v", 3], ǜ: ["v", 4], ü: ["v", 5],
  ń: ["n", 2], ň: ["n", 3], ǹ: ["n", 4], ḿ: ["m", 2],
};

/** "huà" -> "hua4" */
export function syllableToNumbered(syl: string): string {
  let tone = 5;
  let out = "";
  for (const ch of syl.normalize("NFC").toLowerCase()) {
    const m = TONE_MAP[ch];
    if (m) {
      out += m[0];
      if (m[1] !== 5) tone = m[1];
    } else out += ch;
  }
  out = out.replace(/[^a-zv]/g, "");
  return out ? out + tone : "";
}

/** "huà shé tiān zú" -> ["huà","shé","tiān","zú"] */
export function splitPinyin(pinyin: string | null | undefined): string[] {
  if (!pinyin) return [];
  return pinyin
    .normalize("NFC")
    .replace(/[，,。·'’\-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Bỏ dấu thanh: "huà" -> "hua" */
export function stripTones(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFC")) {
    const m = TONE_MAP[ch];
    out += m ? (m[0] === "v" ? "ü" : m[0]) : ch;
  }
  return out;
}

export const HAN_RE = /[㐀-鿿豈-﫿]/;
export const HAN_RE_G = /[㐀-鿿豈-﫿]/g;

/** Khóa so khớp pinyin: bỏ dấu, bỏ khoảng trắng/ký tự lạ, ü -> v. "wáng yáng bǔ láo" -> "wangyangbulao" */
export function pinyinKey(s: string): string {
  return stripTones(s.toLowerCase())
    .replace(/ü/g, "v")
    .replace(/[^a-z]/g, "");
}
