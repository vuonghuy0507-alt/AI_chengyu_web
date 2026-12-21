import { NextResponse } from "next/server";
import { getUser } from "@/lib/data";
import { IS_DEMO } from "@/lib/env";
import { hasGemini } from "@/lib/gemini";

export async function GET() {
  const user = await getUser(true);
  return NextResponse.json(
    { user, demo: IS_DEMO, ai: hasGemini(), google: process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1" },
    { headers: { "cache-control": "no-store" } }
  );
}
