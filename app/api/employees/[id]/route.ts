import { NextResponse } from "next/server";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const [auth, { id }] = await Promise.all([requireApiAuth(), context.params]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user } = auth;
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
      slips: {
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

  let salaryCount = 0;
  let advanceCount = 0;
  const monthSet = new Set<string>();
  const now = Date.now();
  const filterByType = typeParam === "SALARY" || typeParam === "ADVANCE";
  const filterByMonth = /^\d{4}-\d{2}$/.test(monthParam);

  const filteredSlips = [];
  for (const slip of employee.slips) {
    if (slip.type === "SALARY") salaryCount += 1;
    if (slip.type === "ADVANCE") advanceCount += 1;

    const slipIso = slip.slipDate.toISOString();
    const ym = slipIso.slice(0, 7);
    monthSet.add(ym);

    if (filterByType && slip.type !== typeParam) continue;
    if (filterByMonth && ym !== monthParam) continue;

    filteredSlips.push({
      ...slip,
      slipDate: slipIso,
      createdAt: slip.createdAt.toISOString(),
      canDelete:
        user.role === "MASTER" ||
        (slip.uploadedById === user.id &&
          now - slip.createdAt.getTime() <= DELETE_WINDOW_MS),
    });
  }

  return NextResponse.json({
    employee: {
      id: employee.id,
      empCode: employee.empCode,
      name: employee.name,
      outletId: employee.outletId,
      isActive: employee.isActive,
      createdAt: employee.createdAt,
      outlet: employee.outlet,
    },
    counts: {
      all: salaryCount + advanceCount,
      salary: salaryCount,
      advance: advanceCount,
    },
    availableMonths: Array.from(monthSet),
    slips: filteredSlips,
  });
}
