import "server-only";
import nodemailer from "nodemailer";

/** Gửi email qua Gmail của nhóm (App Password). Trả false nếu chưa cấu hình. */
export async function sendGmail(opts: { to: string; subject: string; html: string; text?: string }): Promise<boolean> {
  const pass = process.env.GMAIL_APP_PASSWORD;
  const user = process.env.GMAIL_USER || "chencaoyuan112007@gmail.com";
  if (!pass) return false;
  const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: pass.replace(/\s+/g, "") } });
  await tx.sendMail({ from: `"成语之洋 Chengyu Ocean" <${user}>`, ...opts });
  return true;
}

/** Giới hạn tần suất đơn giản trong bộ nhớ (mỗi máy chủ) */
const hits = new Map<string, number[]>();
export function tooMany(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    hits.set(key, arr);
    return true;
  }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return false;
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}

/** Địa chỉ gốc an toàn để đặt vào link trong email (không tin Host header tùy ý) */
export function siteOrigin(req: Request) {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, "");
  const u = new URL(req.url);
  if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  return "https://chengyu-ocean.vercel.app";
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
