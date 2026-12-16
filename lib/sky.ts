/** Bầu trời theo giờ địa phương của người dùng (múi giờ trình duyệt) */
export type SkyPhase = "dawn" | "day" | "dusk" | "night";

export function skyPhase(d = new Date()): SkyPhase {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 7) return "dawn";
  if (h >= 7 && h < 16.5) return "day";
  if (h >= 16.5 && h < 18.75) return "dusk";
  return "night";
}

export const SKY: Record<SkyPhase, { top: string; bottom: string; sea: [string, string]; glow: string }> = {
  dawn: { top: "#7DD3FC", bottom: "#FDE68A", sea: ["#0369A1", "#0C4A6E"], glow: "rgba(253,186,116,.55)" },
  day: { top: "#0EA5E9", bottom: "#38BDF8", sea: ["#0369A1", "#0C4A6E"], glow: "rgba(254,240,138,.6)" },
  dusk: { top: "#6366F1", bottom: "#FB923C", sea: ["#075985", "#0C4A6E"], glow: "rgba(251,146,60,.55)" },
  night: { top: "#0F172A", bottom: "#1E293B", sea: ["#0C4A6E", "#082F49"], glow: "rgba(226,232,240,.35)" },
};
