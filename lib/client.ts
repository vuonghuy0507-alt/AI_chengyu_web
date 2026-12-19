"use client";

/* Tiện ích phía trình duyệt */

export function lsGet<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function lsSet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

/** Ngày hôm nay theo giờ máy người dùng: YYYY-MM-DD */
export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Giọng nam / nữ có sẵn trong trình duyệt (Windows, macOS, Android, iOS, Chrome…) — nhận theo tên */
const MALE = /yunxi|yunjian|yunyang|yunxia|yunze|yunfeng|yunhao|yunye|kangkang|li-?mu|liang|\bmale\b|男/i;
const FEMALE = /xiaoxiao|xiaoyi|xiaochen|xiaohan|xiaomo|xiaorui|huihui|yaoyao|ting-?ting|mei-?jia|sin-?ji|yu-?shu|lili|google|female|女/i;

function zhVoices(lang: string) {
  const all = window.speechSynthesis?.getVoices() || [];
  const pre = lang.toLowerCase().slice(0, 2);
  const zh = all.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(pre));
  // ưu tiên Trung Quốc đại lục, giọng "Natural"/"Online" (tự nhiên hơn)
  const score = (v: SpeechSynthesisVoice) =>
    (/zh-cn|cmn/i.test(v.lang.replace("_", "-")) ? 4 : 0) + (/natural|online|enhanced|premium/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  return zh.sort((a, b) => score(b) - score(a));
}

/** Phát âm bằng giọng đọc của trình duyệt; voice = "female" | "male" (máy không có giọng nam -> hạ cao độ giọng mặc định) */
export function speak(text: string, lang = "zh-CN", voice?: "female" | "male") {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.8;
    const list = zhVoices(lang);
    let v: SpeechSynthesisVoice | undefined;
    if (voice === "male") v = list.find((x) => MALE.test(x.name));
    else if (voice === "female") v = list.find((x) => FEMALE.test(x.name) && !MALE.test(x.name)) || list.find((x) => !MALE.test(x.name));
    if (voice === "male" && !v) u.pitch = 0.55; // không có giọng nam: giả giọng trầm
    v = v || list[0];
    if (v) u.voice = v;
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    method: init?.json !== undefined ? "POST" : init?.method,
    headers: init?.json !== undefined ? { "content-type": "application/json" } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("401");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  return data as T;
}
