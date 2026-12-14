import "server-only";
import { NextResponse } from "next/server";
import { getUser, type AppUser } from "./data";

export async function requireUser(): Promise<AppUser | NextResponse> {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
  return user;
}

export function isResponse(x: unknown): x is NextResponse {
  return x instanceof NextResponse;
}

export function errorJson(message: string, status = 500) {
  return NextResponse.json({ error: message }, { status });
}
