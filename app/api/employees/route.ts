import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
import { queryEmployeeSummaries } from "@/lib/employeeQueries";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user } = auth;
  const { searchParams } = new URL(request.url);
  const rawOutletId = searchParams.get("outletId")?.trim() || "";
  const rawSearch = searchParams.get("search")?.trim() || "";

  let outletIdFilter: string | undefined;
  if (rawOutletId && rawOutletId !== "ALL") {
    if (!canAccessOutlet(user, rawOutletId)) {
      return NextResponse.json(
        { error: "Forbidden: You do not have access to this outlet." },
        { status: 403 }
      );
    }
    outletIdFilter = rawOutletId;
  }

  const employees = await queryEmployeeSummaries({
    allowedOutletIds: user.role === "MASTER" ? null : user.outletIds,
    outletIdFilter,
    search: rawSearch,
  });

  return NextResponse.json({ employees });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user } = auth;
  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    empCode?: unknown;
    outletId?: unknown;
  } | null;

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const empCode = typeof body?.empCode === "string" ? body.empCode.trim() : "";
  const outletId = typeof body?.outletId === "string" ? body.outletId.trim() : "";

  if (!name || !empCode || !outletId) {
    return NextResponse.json(
      { error: "Employee name, ID, and outlet are required." },
      { status: 400 }
    );
  }

  if (name.length > 100 || empCode.length > 32) {
    return NextResponse.json(
      { error: "Employee name or ID is too long." },
      { status: 400 }
    );
  }

  if (!canAccessOutlet(user, outletId)) {
    return NextResponse.json(
      { error: "Forbidden: You cannot add employees to this outlet." },
      { status: 403 }
    );
  }

  const [outlet, existingDuplicate] = await Promise.all([
    prisma.outlet.findUnique({
      where: { id: outletId },
      select: { id: true, name: true },
    }),
    prisma.employee.findFirst({
      where: {
        outletId,
        empCode: { equals: empCode, mode: "insensitive" },
      },
      select: { id: true },
    }),
  ]);

  if (!outlet) {
    return NextResponse.json({ error: "Selected outlet not found." }, { status: 404 });
  }

  if (existingDuplicate) {
    return NextResponse.json(
      { error: `Employee ID #${empCode} already exists in ${outlet.name}.` },
      { status: 409 }
    );
  }

  try {
    const created = await prisma.employee.create({
      data: {
        name,
        empCode,
        outletId,
      },
      select: {
        id: true,
        empCode: true,
        name: true,
        outletId: true,
        isActive: true,
        createdAt: true,
        outlet: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(
      {
        employee: {
          ...created,
          salaryCount: 0,
          advanceCount: 0,
          totalSlips: 0,
          latestSlipDate: null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: `Employee ID #${empCode} already exists in ${outlet.name}.` },
        { status: 409 }
      );
    }
    console.error("POST /api/employees error:", error);
    return NextResponse.json(
      { error: "Failed to create employee." },
      { status: 500 }
    );
  }
}
