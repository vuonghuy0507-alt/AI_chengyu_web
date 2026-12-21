import { NextResponse } from "next/server";
import { fromWmo, randomWeather, type Weather } from "@/lib/weather";

/**
 * Thời tiết tại vị trí GẦN ĐÚNG của người dùng cho game câu cá.
 * - Vị trí lấy từ header địa lý Vercel gắn theo IP (thành phố, toạ độ làm tròn) — KHÔNG lưu lại.
 * - Thời tiết hiện tại từ Open-Meteo (miễn phí, không cần khoá).
 * - Không xác định được -> thời tiết ngẫu nhiên.
 */
const cache = new Map<string, { at: number; w: Weather }>();

export async function GET(req: Request) {
  const h = req.headers;
  const lat = Number(h.get("x-vercel-ip-latitude"));
  const lon = Number(h.get("x-vercel-ip-longitude"));
  let city: string | null = null;
  try {
    city = h.get("x-vercel-ip-city") ? decodeURIComponent(h.get("x-vercel-ip-city")!) : null;
  } catch {}
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) {
    return NextResponse.json(randomWeather(), { headers: { "cache-control": "no-store" } });
  }
  const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 20 * 60_000) return NextResponse.json({ ...hit.w, city });
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code,is_day,wind_speed_10m&timezone=auto`;
    const r = await fetch(url, { signal: AbortSignal.timeout(3500), cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { current?: { temperature_2m?: number; weather_code?: number; is_day?: number; wind_speed_10m?: number } };
    const c = j.current || {};
    const code = Number(c.weather_code ?? 0);
    const kind = fromWmo(code);
    const w: Weather = {
      kind,
      night: c.is_day === 0,
      rainbow: (code === 1 || code === 2) && c.is_day !== 0,
      wind: Math.round(Number(c.wind_speed_10m ?? 10)),
      temp: c.temperature_2m != null ? Math.round(c.temperature_2m) : null,
      city,
      source: "ip",
    };
    cache.set(key, { at: Date.now(), w });
    if (cache.size > 500) cache.clear();
    return NextResponse.json(w);
  } catch (e) {
    console.error("[weather]", (e as Error).message);
    return NextResponse.json({ ...randomWeather(), city });
  }
}
