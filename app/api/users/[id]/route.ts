import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireMasterApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireMasterApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user: currentUser } = auth;
  const { id } = await context.params;

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    outletIds?: unknown;
    isActive?: unknown;
    password?: unknown;
  } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updateData: {
    name?: string;
    isActive?: boolean;
    passwordHash?: string;
  } = {};

  if (body.name !== undefined) {
    const trimmedName = typeof body.name === "string" ? body.name.trim() : "";
    if (!trimmedName) {
      return NextResponse.json({ error: "Name cannot be empty." }, { status: 400 });
    }
    updateData.name = trimmedName;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      return NextResponse.json({ error: "isActive must be a boolean." }, { status: 400 });
    }
    if (target.id === currentUser.id && body.isActive === false) {
      return NextResponse.json(
        { error: "You cannot revoke access to your own Master account." },
        { status: 400 }
      );
    }
    if (target.role === "MASTER" && body.isActive === false) {
      return NextResponse.json(
        { error: "Master Admin accounts cannot be deactivated." },
        { status: 400 }
      );
    }
    updateData.isActive = body.isActive;
  }

  if (body.password !== undefined && body.password !== "") {
    if (typeof body.password !== "string" || body.password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }
    updateData.passwordHash = await bcrypt.hash(body.password, 10);
  }

  let validatedOutletIds: string[] | null = null;
  if (body.outletIds !== undefined && target.role !== "MASTER") {
    if (!Array.isArray(body.outletIds)) {
      return NextResponse.json(
        { error: "outletIds must be an array." },
        { status: 400 }
      );
    }
    const deduped = Array.from(
      new Set(
        body.outletIds.filter((oid): oid is string => typeof oid === "string" && oid.trim().length > 0)
      )
    );
    if (deduped.length === 0) {
      return NextResponse.json(
        { error: "Assign at least one outlet to this user." },
        { status: 400 }
      );
    }

    const validOutlets = await prisma.outlet.findMany({
      where: { id: { in: deduped } },
      select: { id: true },
    });
    if (validOutlets.length !== deduped.length) {
      return NextResponse.json(
        { error: "One or more selected outlets are invalid." },
        { status: 400 }
      );
    }
    validatedOutletIds = deduped;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (validatedOutletIds !== null) {
      await tx.userOutlet.deleteMany({ where: { userId: id } });
      await tx.userOutlet.createMany({
        data: validatedOutletIds.map((outletId) => ({ userId: id, outletId })),
      });
    }

    return tx.user.update({
      where: { id },
      data: updateData,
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
  });

  return NextResponse.json({
    user: {
      id: updated.id,
      name: updated.name,
      username: updated.username,
      role: updated.role,
      isActive: updated.isActive,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      outlets: updated.outlets.map((o) => o.outlet),
      uploadedSlipsCount: updated._count.uploadedSlips,
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireMasterApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user: currentUser } = auth;
  const { id } = await context.params;

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      _count: { select: { uploadedSlips: true } },
    },
  });

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (target.id === currentUser.id || target.role === "MASTER") {
    return NextResponse.json(
      { error: "Master Admin accounts cannot be deleted." },
      { status: 400 }
    );
  }

  if (target._count.uploadedSlips > 0) {
    return NextResponse.json(
      {
        error:
          "This user has uploaded slips. Revoke access instead to preserve audit logs.",
      },
      { status: 409 }
    );
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
