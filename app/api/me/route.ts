import { NextResponse } from "next/server";
import { getUser } from "@/lib/data";
import { IS_DEMO } from "@/lib/env";
import { hasGemini } from "@/lib/gemini";

export async function GET() {
  const user = await getUser();
  return NextResponse.json({ user, demo: IS_DEMO, ai: hasGemini() });
}
