import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

// Trả dữ liệu nét chữ cho Hanzi Writer từ gói hanzi-writer-data (không phụ thuộc CDN)
export async function GET(_req: Request, ctx: { params: Promise<{ char: string }> }) {
  const { char } = await ctx.params;
  const c = [...decodeURIComponent(char)][0] || "";
  if (!/[㐀-鿿豈-﫿]/.test(c)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const file = join(process.cwd(), "node_modules", "hanzi-writer-data", `${c}.json`);
    const json = await readFile(file, "utf8");
    return new NextResponse(json, {
      headers: { "content-type": "application/json", "cache-control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
}
