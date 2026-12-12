import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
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

  let outletFilter: Prisma.EmployeeWhereInput["outletId"];
  if (rawOutletId && rawOutletId !== "ALL") {
    if (!canAccessOutlet(user, rawOutletId)) {
      return NextResponse.json(
        { error: "Forbidden: You do not have access to this outlet." },
        { status: 403 }
      );
    }
    outletFilter = rawOutletId;
  } else if (user.role !== "MASTER") {
    if (user.outletIds.length === 0) {
      return NextResponse.json({ employees: [] });
    }
    outletFilter = { in: user.outletIds };
  }

  const tokens = rawSearch
    .split(/\s+/)
    .map((t) => t.replace(/^#+/, "").trim())
    .filter(Boolean);

  const searchConditions: Prisma.EmployeeWhereInput[] = tokens.map((token) => ({
    OR: [
      { name: { contains: token, mode: "insensitive" } },
      { empCode: { contains: token, mode: "insensitive" } },
    ],
  }));

  const employees = await prisma.employee.findMany({
    where: {
      isActive: true,
      ...(outletFilter ? { outletId: outletFilter } : {}),
      ...(searchConditions.length > 0 ? { AND: searchConditions } : {}),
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
    orderBy: [{ name: "asc" }, { empCode: "asc" }],
  });

  if (employees.length === 0) {
    return NextResponse.json({ employees: [] });
  }

  const stats = await prisma.slip.groupBy({
    by: ["employeeId", "type"],
    where: {
      employeeId: { in: employees.map((e) => e.id) },
    },
    _count: { _all: true },
    _max: { slipDate: true },
  });

  const summaryMap = new Map<
    string,
    { salaryCount: number; advanceCount: number; latestSlipDate: Date | null }
  >();

  for (const row of stats) {
    const existing = summaryMap.get(row.employeeId) ?? {
      salaryCount: 0,
      advanceCount: 0,
      latestSlipDate: null,
    };

    if (row.type === "SALARY") {
      existing.salaryCount += row._count._all;
    } else if (row.type === "ADVANCE") {
      existing.advanceCount += row._count._all;
    }

    const rowMax = row._max.slipDate;
    if (rowMax && (!existing.latestSlipDate || rowMax > existing.latestSlipDate)) {
      existing.latestSlipDate = rowMax;
    }

    summaryMap.set(row.employeeId, existing);
  }

  const result = employees.map((emp) => {
    const summary = summaryMap.get(emp.id);
    const salaryCount = summary?.salaryCount ?? 0;
    const advanceCount = summary?.advanceCount ?? 0;
    return {
      ...emp,
      salaryCount,
      advanceCount,
      totalSlips: salaryCount + advanceCount,
      latestSlipDate: summary?.latestSlipDate
        ? summary.latestSlipDate.toISOString()
        : null,
    };
  });

  return NextResponse.json({ employees: result });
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

  const outlet = await prisma.outlet.findUnique({
    where: { id: outletId },
    select: { id: true, name: true },
  });

  if (!outlet) {
    return NextResponse.json({ error: "Selected outlet not found." }, { status: 404 });
  }

  const existingDuplicate = await prisma.employee.findFirst({
    where: {
      outletId,
      empCode: { equals: empCode, mode: "insensitive" },
    },
    select: { id: true },
  });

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
