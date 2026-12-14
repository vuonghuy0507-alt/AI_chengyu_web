import "server-only";
import { GoogleGenAI } from "@google/genai";

/**
 * Kết nối Gemini. Hỗ trợ 1 key (GEMINI_API_KEY) hoặc nhiều key xoay vòng
 * (GEMINI_API_KEY_1 ... GEMINI_API_KEY_10) giống script ai_translate của nhóm.
 * Model mặc định: gemini-3.5-flash-lite (đổi bằng biến GEMINI_MODEL).
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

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

async function withRotation<T>(fn: (ai: GoogleGenAI) => Promise<T>): Promise<T> {
  const ks = keys();
  if (!ks.length) throw new Error("NO_GEMINI_KEY");
  let lastErr: unknown;
  for (let attempt = 0; attempt < ks.length; attempt++) {
    const key = ks[(cursor + attempt) % ks.length];
    try {
      const r = await fn(client(key));
      cursor = (cursor + attempt) % ks.length;
      return r;
    } catch (e) {
      lastErr = e;
      const msg = String((e as Error)?.message || e);
      // Chỉ thử key khác khi hết quota / quá tải
      if (!/429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded/i.test(msg)) throw e;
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
  const res = await withRotation((ai) =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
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
  const text = await geminiText({ ...opts, json: true });
  return parseLooseJSON<T>(text);
}

export function parseLooseJSON<T>(text: string): T {
  let t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(t) as T;
  } catch {
    const start = t.search(/[\[{]/);
    const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (start >= 0 && end > start) {
      t = t.slice(start, end + 1);
      return JSON.parse(t) as T;
    }
    throw new Error("JSON không hợp lệ từ Gemini");
  }
}

/** Stream văn bản từ Gemini (dùng cho chatbot) */
export async function geminiStream(opts: {
  history: ChatTurn[];
  system?: string;
}): Promise<AsyncGenerator<string>> {
  const stream = await withRotation((ai) =>
    ai.models.generateContentStream({
      model: GEMINI_MODEL,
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
