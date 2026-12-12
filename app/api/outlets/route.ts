import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  return NextResponse.json({ outlets: auth.user.outlets });
}
