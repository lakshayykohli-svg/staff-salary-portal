import { requirePageAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { EmployeeSummary } from "@/lib/types";
import { EmployeeDirectoryClient } from "@/components/EmployeeDirectoryClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
}) {
  const user = await requirePageAuth();
  const params = await searchParams;

  const outletWhere =
    user.role === "MASTER"
      ? {}
      : { outletId: { in: user.outletIds.length > 0 ? user.outletIds : ["__none__"] } };

  const employees = await prisma.employee.findMany({
    where: {
      isActive: true,
      ...outletWhere,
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

  const stats =
    employees.length > 0
      ? await prisma.slip.groupBy({
          by: ["employeeId", "type"],
          where: { employeeId: { in: employees.map((e) => e.id) } },
          _count: { _all: true },
          _max: { slipDate: true },
        })
      : [];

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
    if (row.type === "SALARY") existing.salaryCount += row._count._all;
    if (row.type === "ADVANCE") existing.advanceCount += row._count._all;
    if (
      row._max.slipDate &&
      (!existing.latestSlipDate || row._max.slipDate > existing.latestSlipDate)
    ) {
      existing.latestSlipDate = row._max.slipDate;
    }
    summaryMap.set(row.employeeId, existing);
  }

  const initialEmployees: EmployeeSummary[] = employees.map((emp) => {
    const s = summaryMap.get(emp.id);
    const salaryCount = s?.salaryCount ?? 0;
    const advanceCount = s?.advanceCount ?? 0;
    return {
      id: emp.id,
      empCode: emp.empCode,
      name: emp.name,
      outletId: emp.outletId,
      isActive: emp.isActive,
      createdAt: emp.createdAt.toISOString(),
      outlet: emp.outlet,
      salaryCount,
      advanceCount,
      totalSlips: salaryCount + advanceCount,
      latestSlipDate: s?.latestSlipDate ? s.latestSlipDate.toISOString() : null,
    };
  });

  return (
    <EmployeeDirectoryClient
      user={{
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        outletIds: user.outletIds,
        outlets: user.outlets,
      }}
      outlets={user.outlets}
      initialEmployees={initialEmployees}
      openAddInitially={params.add === "1"}
    />
  );
}
