"use client";

import { api } from "@/lib/client";

/**
 * Tải trước chi tiết thành ngữ khi người dùng rê chuột / chạm vào một kết quả,
 * để lúc bấm mở thì dữ liệu thường đã sẵn sàng (cảm giác mở tức thì).
 * Mỗi bản tải trước chỉ dùng 1 lần và sống tối đa 60 giây để trạng thái "đã lưu" không bị cũ.
 */
const cache = new Map<string, { at: number; p: Promise<unknown> }>();
const TTL = 60_000;

export function prefetchIdiom(id: string | number) {
  const key = String(id);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return;
  const p = api(`/api/idiom/${encodeURIComponent(key)}`);
  p.catch(() => cache.delete(key));
  cache.set(key, { at: Date.now(), p });
}

export function loadIdiom<T>(id: string): Promise<T> {
  const hit = cache.get(id);
  cache.delete(id);
  if (hit && Date.now() - hit.at < TTL) return hit.p as Promise<T>;
  return api<T>(`/api/idiom/${encodeURIComponent(id)}`);
}

/** props gắn vào nút/thẻ kết quả: rê chuột, focus hoặc chạm là tải trước */
export const prefetchProps = (id: string | number) => ({
  onMouseEnter: () => prefetchIdiom(id),
  onFocus: () => prefetchIdiom(id),
  onTouchStart: () => prefetchIdiom(id),
});
