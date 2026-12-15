import "server-only";
import { GoogleGenAI } from "@google/genai";

/**
 * Kết nối Gemini. Hỗ trợ 1 key (GEMINI_API_KEY) hoặc nhiều key xoay vòng
 * (GEMINI_API_KEY_1 ... GEMINI_API_KEY_10) giống script ai_translate của nhóm.
 * Model mặc định: gemini-3.5-flash-lite (đổi bằng biến GEMINI_MODEL).
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

/** Model dự phòng khi model chính quá tải (503) hoặc hết lượt (429). Đổi bằng GEMINI_FALLBACK_MODELS="a,b" */
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || "gemini-3.1-flash-lite,gemini-2.5-flash-lite")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

function models(): string[] {
  return [...new Set([GEMINI_MODEL, ...FALLBACK_MODELS])];
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function keys(): string[] {
  const list: string[] = [];
  if (process.env.GEMINI_API_KEY) list.push(process.env.GEMINI_API_KEY);
  for (let i = 1; i <= 10; i++) {
    const k = process.env[`GEMINI_API_KEY_${i}`];
    if (k && !list.includes(k)) list.push(k);
  }
  return list;
}

let cursor = 0;
const clients = new Map<string, GoogleGenAI>();
function client(key: string) {
  let c = clients.get(key);
  if (!c) {
    c = new GoogleGenAI({ apiKey: key });
    clients.set(key, c);
  }
  return c;
}

export function hasGemini() {
  return keys().length > 0;
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
export type ChatTurn = { role: "user" | "model"; parts: Part[] };

/**
 * Thử lần lượt: từng model (chính -> dự phòng) x từng API key.
 * Chỉ chuyển sang lượt khác khi lỗi tạm thời (quá tải / hết quota / model không tồn tại).
 */
async function withRotation<T>(fn: (ai: GoogleGenAI, model: string) => Promise<T>): Promise<T> {
  const ks = keys();
  if (!ks.length) throw new Error("NO_GEMINI_KEY");
  let lastErr: unknown;
  let attempt = 0;
  for (const model of models()) {
    for (let k = 0; k < ks.length; k++) {
      const key = ks[(cursor + k) % ks.length];
      try {
        const r = await fn(client(key), model);
        cursor = (cursor + k) % ks.length;
        return r;
      } catch (e) {
        lastErr = e;
        const msg = String((e as Error)?.message || e);
        const retryable = /429|500|503|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|high demand|INTERNAL|404|NOT_FOUND|not found/i.test(msg);
        if (!retryable) throw e;
        attempt++;
        if (attempt < 6) await sleep(Math.min(300 * attempt, 1200));
      }
    }
  }
  throw lastErr;
}

/** Gọi Gemini lấy văn bản */
export async function geminiText(opts: {
  prompt: string | Part[];
  system?: string;
  json?: boolean;
  temperature?: number;
}): Promise<string> {
  const contents =
    typeof opts.prompt === "string" ? opts.prompt : [{ role: "user", parts: opts.prompt }];
  const res = await withRotation((ai, model) =>
    ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: opts.system,
        responseMimeType: opts.json ? "application/json" : undefined,
        temperature: opts.temperature ?? 0.8,
      },
    })
  );
  const text = res.text;
  if (!text) throw new Error("Gemini không trả về nội dung");
  return text;
}

/** Gọi Gemini và parse JSON (chịu được ```json ... ```) */
export async function geminiJSON<T>(opts: {
  prompt: string | Part[];
  system?: string;
  temperature?: number;
}): Promise<T> {
  // Model Lite đôi khi trả JSON hỏng -> sửa lỗi nhỏ, nếu vẫn hỏng thì hỏi lại 1 lần
  let lastErr: unknown;
  for (let i = 0; i < 2; i++) {
    const text = await geminiText({ ...opts, json: true, temperature: i === 0 ? opts.temperature : 0.2 });
    try {
      return parseLooseJSON<T>(text);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

/** Sửa các lỗi JSON hay gặp: dấu phẩy thừa, chú thích, ngoặc kép kiểu Trung/thông minh ở vị trí khóa */
function repairJSON(t: string): string {
  return t
    .replace(/\/\/[^\n"]*$/gm, "")
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/[\u201c\u201d]([A-Za-z_][A-Za-z0-9_]*)[\u201c\u201d]\s*:/g, '"$1":')
    .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":');
}

export function parseLooseJSON<T>(text: string): T {
  let t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = t.search(/[\[{]/);
  const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try {
    return JSON.parse(t) as T;
  } catch {
    try {
      return JSON.parse(repairJSON(t)) as T;
    } catch {
      throw new Error("JSON không hợp lệ từ Gemini");
    }
  }
}

/** Stream văn bản từ Gemini (dùng cho chatbot) */
export async function geminiStream(opts: {
  history: ChatTurn[];
  system?: string;
}): Promise<AsyncGenerator<string>> {
  const stream = await withRotation((ai, model) =>
    ai.models.generateContentStream({
      model,
      contents: opts.history,
      config: { systemInstruction: opts.system, temperature: 0.7 },
    })
  );
  async function* gen() {
    for await (const chunk of stream) {
      const t = chunk.text;
      if (t) yield t;
    }
  }
  return gen();
}
