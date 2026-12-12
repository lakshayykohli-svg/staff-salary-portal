import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  return NextResponse.json({
    user: {
      id: auth.user.id,
      name: auth.user.name,
      username: auth.user.username,
      role: auth.user.role,
      outletIds: auth.user.outletIds,
      outlets: auth.user.outlets,
    },
  });
}
