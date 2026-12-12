import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user } = auth;
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const typeParam = (searchParams.get("type") || "ALL").toUpperCase();
  const monthParam = searchParams.get("month")?.trim() || "";

  const employee = await prisma.employee.findUnique({
    where: { id },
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

  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  if (!canAccessOutlet(user, employee.outletId)) {
    return NextResponse.json(
      { error: "Forbidden: You do not have access to this employee." },
      { status: 403 }
    );
  }

  const slipWhere: Prisma.SlipWhereInput = { employeeId: id };

  if (typeParam === "SALARY" || typeParam === "ADVANCE") {
    slipWhere.type = typeParam;
  }

  if (/^\d{4}-\d{2}$/.test(monthParam)) {
    const [yearStr, monthStr] = monthParam.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) {
      const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0));
      const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0));
      slipWhere.slipDate = {
        gte: start,
        lt: end,
      };
    }
  }

  const [slips, typeCounts, allDates] = await Promise.all([
    prisma.slip.findMany({
      where: slipWhere,
      select: {
        id: true,
        type: true,
        slipDate: true,
        note: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        uploadedById: true,
        createdAt: true,
        uploadedBy: {
          select: { id: true, name: true, username: true },
        },
      },
      orderBy: [{ slipDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.slip.groupBy({
      by: ["type"],
      where: { employeeId: id },
      _count: { _all: true },
    }),
    prisma.slip.findMany({
      where: { employeeId: id },
      select: { slipDate: true },
      orderBy: { slipDate: "desc" },
    }),
  ]);

  let salaryCount = 0;
  let advanceCount = 0;
  for (const item of typeCounts) {
    if (item.type === "SALARY") salaryCount = item._count._all;
    if (item.type === "ADVANCE") advanceCount = item._count._all;
  }

  const monthSet = new Set<string>();
  for (const row of allDates) {
    monthSet.add(row.slipDate.toISOString().slice(0, 7));
  }

  const now = Date.now();
  const formattedSlips = slips.map((slip) => ({
    ...slip,
    slipDate: slip.slipDate.toISOString(),
    createdAt: slip.createdAt.toISOString(),
    canDelete:
      user.role === "MASTER" ||
      (slip.uploadedById === user.id &&
        now - slip.createdAt.getTime() <= DELETE_WINDOW_MS),
  }));

  return NextResponse.json({
    employee,
    counts: {
      all: salaryCount + advanceCount,
      salary: salaryCount,
      advance: advanceCount,
    },
    availableMonths: Array.from(monthSet),
    slips: formattedSlips,
  });
}
