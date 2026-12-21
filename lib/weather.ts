/** Kiểu thời tiết dùng trong game câu cá (dùng chung client/server) */
export type WeatherKind = "clear" | "cloudy" | "rain" | "storm" | "snow" | "fog";
export interface Weather {
  kind: WeatherKind;
  night: boolean;
  /** cầu vồng (trời quang sau mưa / nắng nhẹ) */
  rainbow: boolean;
  /** gió km/h — quyết định độ cao sóng */
  wind: number;
  temp: number | null;
  city: string | null;
  source: "ip" | "random";
}
export const WEATHER_KINDS: WeatherKind[] = ["clear", "cloudy", "rain", "storm", "snow", "fog"];

/** Mã thời tiết WMO (Open-Meteo) -> kiểu trong game */
export function fromWmo(code: number): WeatherKind {
  if (code === 45 || code === 48) return "fog";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return code === 65 || code === 82 ? "storm" : "rain";
  if (code === 3) return "cloudy";
  return "clear";
}

export function randomWeather(): Weather {
  const r = Math.random();
  const kind: WeatherKind = r < 0.38 ? "clear" : r < 0.56 ? "cloudy" : r < 0.72 ? "rain" : r < 0.83 ? "storm" : r < 0.93 ? "snow" : "fog";
  const h = new Date().getHours();
  return { kind, night: h < 6 || h >= 19, rainbow: kind === "clear" && Math.random() < 0.35, wind: kind === "storm" ? 45 : kind === "rain" ? 22 : 10, temp: null, city: null, source: "random" };
}
