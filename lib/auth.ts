import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "@/lib/jwt";

export { SESSION_COOKIE_NAME, signSessionToken, verifySessionToken };

export interface SessionOutlet {
  id: string;
  name: string;
}

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: Role;
  isActive: boolean;
  outletIds: string[];
  outlets: SessionOutlet[];
}

export type SessionCheckResult =
  | { status: "unauthenticated" }
  | { status: "revoked" }
  | { status: "authenticated"; user: SessionUser };

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Verifies BOTH the JWT signature and PostgreSQL User.isActive + assigned outlets.
 * Uses JWT role hint to parallelize MASTER outlet lookup in a single DB round-trip.
 */
export const getSessionStatus = cache(async (): Promise<SessionCheckResult> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return { status: "unauthenticated" };
  }

  const verified = await verifySessionToken(token);
  if (!verified) {
    return { status: "unauthenticated" };
  }

  const userQuery = prisma.user.findUnique({
    where: { id: verified.userId },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
      outlets: {
        select: {
          outlet: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          outlet: {
            createdAt: "asc",
          },
        },
      },
    },
  });

  const [dbUser, masterOutlets] =
    verified.role === "MASTER"
      ? await Promise.all([
          userQuery,
          prisma.outlet.findMany({
            select: { id: true, name: true },
            orderBy: { createdAt: "asc" },
          }),
        ])
      : [await userQuery, null];

  if (!dbUser || !dbUser.isActive) {
    return { status: "revoked" };
  }

  const outlets: SessionOutlet[] =
    dbUser.role === "MASTER"
      ? (masterOutlets ??
        (await prisma.outlet.findMany({
          select: { id: true, name: true },
          orderBy: { createdAt: "asc" },
        })))
      : dbUser.outlets.map((uo) => uo.outlet);

  return {
    status: "authenticated",
    user: {
      id: dbUser.id,
      name: dbUser.name,
      username: dbUser.username,
      role: dbUser.role,
      isActive: dbUser.isActive,
      outletIds: outlets.map((o) => o.id),
      outlets,
    },
  };
});

export async function requirePageAuth(): Promise<SessionUser> {
  const result = await getSessionStatus();
  if (result.status === "revoked") {
    redirect("/api/auth/revoked");
  }
  if (result.status === "unauthenticated") {
    redirect("/login");
  }
  return result.user;
}

export async function requireMasterPageAuth(): Promise<SessionUser> {
  const user = await requirePageAuth();
  if (user.role !== "MASTER") {
    redirect("/");
  }
  return user;
}

export async function requireApiAuth(): Promise<
  | { user: SessionUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const result = await getSessionStatus();
  if (result.status === "revoked") {
    const res = NextResponse.json(
      {
        error: "Your access has been revoked. Contact Admin.",
        code: "REVOKED",
      },
      { status: 401 }
    );
    clearSessionCookie(res);
    return { user: null, errorResponse: res };
  }

  if (result.status === "unauthenticated") {
    const res = NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401 }
    );
    clearSessionCookie(res);
    return { user: null, errorResponse: res };
  }

  return { user: result.user, errorResponse: null };
}

export async function requireMasterApiAuth(): Promise<
  | { user: SessionUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth;
  }
  if (auth.user.role !== "MASTER") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Forbidden: Master Admin access required." },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export function canAccessOutlet(user: SessionUser, outletId: string): boolean {
  if (user.role === "MASTER") {
    return true;
  }
  return user.outletIds.includes(outletId);
}
