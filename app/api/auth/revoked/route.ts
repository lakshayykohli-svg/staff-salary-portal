import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function GET(request: Request) {
  const loginUrl = new URL("/login?revoked=1", request.url);
  const response = NextResponse.redirect(loginUrl);
  clearSessionCookie(response);
  return response;
}
