import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Kho lưu dữ liệu phụ (bộ thẻ, lịch sử tra cứu, ý kiến, báo lỗi…) dạng file JSON trong Supabase Storage.
 * - Máy chủ tự tạo kho (bucket) riêng tư nếu chưa có -> KHÔNG cần chạy thêm file SQL.
 * - Chỉ đọc/ghi qua API phía server bằng khóa quản trị; mỗi người dùng một thư mục riêng.
 * - Chạy thử không có Supabase (demo): lưu tạm trong bộ nhớ tiến trình.
 */
const BUCKET = "app-data";
const g = globalThis as unknown as { __memStore?: Map<string, string>; __bucketReady?: boolean };
const mem = (g.__memStore ??= new Map<string, string>());

async function ready() {
  const admin = createAdminClient();
  if (!admin) return null;
  if (!g.__bucketReady) {
    const { data } = await admin.storage.getBucket(BUCKET);
    if (!data) {
      const { error } = await admin.storage.createBucket(BUCKET, { public: false });
      if (error && !/already exists/i.test(error.message)) throw new Error("bucket: " + error.message);
    }
    g.__bucketReady = true;
  }
  return admin;
}

export async function readJson<T>(path: string, fallback: T): Promise<T> {
  const admin = await ready();
  if (!admin) {
    const v = mem.get(path);
    return v ? (JSON.parse(v) as T) : fallback;
  }
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) return fallback;
  try {
    return JSON.parse(await data.text()) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(path: string, value: unknown): Promise<void> {
  const body = JSON.stringify(value);
  const admin = await ready();
  if (!admin) {
    mem.set(path, body);
    return;
  }
  const { error } = await admin.storage.from(BUCKET).upload(path, new Blob([body], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  if (error) throw new Error(error.message);
}

/** Ghi một bản ghi mới thành file riêng (không ghi đè lẫn nhau khi nhiều người gửi cùng lúc) */
export async function appendRecord(folder: string, record: Record<string, unknown>): Promise<void> {
  const name = `${folder}/${new Date().toISOString().replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}.json`;
  await writeJson(name, record);
}

/** Đọc toàn bộ bản ghi trong một thư mục (sắp theo thời gian) */
export async function listRecords<T>(folder: string): Promise<T[]> {
  const admin = await ready();
  if (!admin) {
    return [...mem.entries()]
      .filter(([k]) => k.startsWith(folder + "/"))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => JSON.parse(v) as T);
  }
  const names: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(BUCKET).list(folder, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error || !data?.length) break;
    names.push(...data.filter((f) => f.name.endsWith(".json")).map((f) => `${folder}/${f.name}`));
    if (data.length < 1000) break;
  }
  const out: T[] = [];
  for (let i = 0; i < names.length; i += 20) {
    const chunk = await Promise.all(names.slice(i, i + 20).map((n) => readJson<T | null>(n, null)));
    for (const r of chunk) if (r) out.push(r);
  }
  return out;
}

/** Đọc / ghi file nhị phân (vd âm thanh mp3 đã tạo sẵn) trong kho riêng tư */
export async function readBinary(path: string): Promise<Buffer | null> {
  const admin = await ready().catch(() => null);
  if (!admin) return null;
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function writeBinary(path: string, buf: Buffer, contentType: string): Promise<void> {
  const admin = await ready().catch(() => null);
  if (!admin) return;
  await admin.storage.from(BUCKET).upload(path, new Blob([new Uint8Array(buf)], { type: contentType }), { upsert: true, contentType });
}
