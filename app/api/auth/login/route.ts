import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { metric } from "@vercel/functions";
import { prisma } from "@/lib/prisma";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const body = (await request.json().catch(() => null)) as {
      username?: unknown;
      password?: unknown;
    } | null;

    const username =
      typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        name: true,
        username: true,
        passwordHash: true,
        role: true,
        isActive: true,
        outlets: {
          select: {
            outlet: {
              select: { id: true, name: true },
            },
          },
          orderBy: { outlet: { createdAt: "asc" } },
        },
      },
    });

    if (!user) {
      metric("auth.login", 1, { outcome: "invalid" });
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      metric("auth.login", 1, { outcome: "invalid" });
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      metric("auth.login", 1, { outcome: "revoked" });
      return NextResponse.json(
        {
          error: "Your access has been revoked. Contact Admin.",
          code: "REVOKED",
        },
        { status: 403 }
      );
    }

    const outlets =
      user.role === "MASTER"
        ? await prisma.outlet.findMany({
            select: { id: true, name: true },
            orderBy: { createdAt: "asc" },
          })
        : user.outlets.map((uo) => uo.outlet);

    const token = await signSessionToken(user.id, user.role);
    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        outletIds: outlets.map((o) => o.id),
        outlets,
      },
    });

    attachSessionCookie(response, token);
    metric("auth.login", 1, { outcome: "success" });
    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    metric("auth.login", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Failed to sign in. Please try again." },
      { status: 500 }
    );
  } finally {
    metric("auth.login_duration_ms", performance.now() - startedAt);
  }
}
