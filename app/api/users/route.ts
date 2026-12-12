import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { requireMasterApiAuth } from "@/lib/auth";
import {
  decryptPasswordForAdminView,
  encryptPasswordForAdminView,
} from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireMasterApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      username: true,
      encryptedPassword: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      outlets: {
        select: {
          outlet: {
            select: { id: true, name: true },
          },
        },
        orderBy: { outlet: { createdAt: "asc" } },
      },
      _count: {
        select: { uploadedSlips: true },
      },
    },
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
  });

  const formatted = users.map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    viewablePassword: decryptPasswordForAdminView(u.encryptedPassword),
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
    outlets: u.outlets.map((o) => o.outlet),
    uploadedSlipsCount: u._count.uploadedSlips,
  }));

  return NextResponse.json({ users: formatted });
}

export async function POST(request: Request) {
  const auth = await requireMasterApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    username?: unknown;
    password?: unknown;
    outletIds?: unknown;
  } | null;

  const username =
    typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const name =
    typeof body?.name === "string" && body.name.trim()
      ? body.name.trim()
      : username;
  const password = typeof body?.password === "string" ? body.password : "";
  const outletIds = Array.isArray(body?.outletIds)
    ? Array.from(
        new Set(
          body.outletIds.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0
          )
        )
      )
    : [];

  if (!username || !password) {
    return NextResponse.json(
      { error: "Username and password are required." },
      { status: 400 }
    );
  }

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return NextResponse.json(
      {
        error:
          "Username must be 3-32 characters and use only lowercase letters, numbers, dots, underscores, or hyphens.",
      },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters long." },
      { status: 400 }
    );
  }

  if (outletIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one outlet for this user." },
      { status: 400 }
    );
  }

  const [existingUser, validOutlets] = await Promise.all([
    prisma.user.findUnique({ where: { username }, select: { id: true } }),
    prisma.outlet.findMany({
      where: { id: { in: outletIds } },
      select: { id: true },
    }),
  ]);

  if (existingUser) {
    return NextResponse.json(
      { error: `Username '${username}' is already taken.` },
      { status: 409 }
    );
  }

  if (validOutlets.length !== outletIds.length) {
    return NextResponse.json(
      { error: "One or more selected outlets are invalid." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const encryptedPassword = encryptPasswordForAdminView(password);

  const created = await prisma.user.create({
    data: {
      name,
      username,
      passwordHash,
      encryptedPassword,
      role: Role.OUTLET_USER,
      isActive: true,
      outlets: {
        create: outletIds.map((outletId) => ({ outletId })),
      },
    },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      outlets: {
        select: {
          outlet: { select: { id: true, name: true } },
        },
        orderBy: { outlet: { createdAt: "asc" } },
      },
      _count: { select: { uploadedSlips: true } },
    },
  });

  return NextResponse.json(
    {
      user: {
        id: created.id,
        name: created.name,
        username: created.username,
        viewablePassword: password,
        role: created.role,
        isActive: created.isActive,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
        outlets: created.outlets.map((o) => o.outlet),
        uploadedSlipsCount: created._count.uploadedSlips,
      },
    },
    { status: 201 }
  );
}
