import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { EmployeeSummary } from "@/lib/types";

interface RawEmployeeSummaryRow {
  id: string;
  empCode: string;
  name: string;
  outletId: string;
  isActive: boolean;
  createdAt: Date;
  outletName: string;
  salaryCount: number;
  advanceCount: number;
  totalSlips: number;
  latestSlipDate: Date | null;
}

export async function queryEmployeeSummaries(params: {
  allowedOutletIds: string[] | null; // null means all outlets (MASTER)
  outletIdFilter?: string;
  search?: string;
}): Promise<EmployeeSummary[]> {
  const conditions: Prisma.Sql[] = [Prisma.sql`e."isActive" = true`];

  if (params.outletIdFilter) {
    conditions.push(Prisma.sql`e."outletId" = ${params.outletIdFilter}`);
  } else if (params.allowedOutletIds !== null) {
    if (params.allowedOutletIds.length === 0) {
      return [];
    }
    conditions.push(
      Prisma.sql`e."outletId" IN (${Prisma.join(params.allowedOutletIds)})`
    );
  }

  const tokens = (params.search ?? "")
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^#+/, "").trim())
    .filter(Boolean);

  for (const token of tokens) {
    const pattern = `%${token}%`;
    conditions.push(
      Prisma.sql`(e."name" ILIKE ${pattern} OR e."empCode" ILIKE ${pattern})`
    );
  }

  const whereClause = Prisma.join(conditions, " AND ");

  const rows = await prisma.$queryRaw<RawEmployeeSummaryRow[]>(Prisma.sql`
    SELECT
      e."id",
      e."empCode",
      e."name",
      e."outletId",
      e."isActive",
      e."createdAt",
      o."name" AS "outletName",
      COALESCE(SUM(CASE WHEN s."type" = 'SALARY' THEN 1 ELSE 0 END), 0)::int AS "salaryCount",
      COALESCE(SUM(CASE WHEN s."type" = 'ADVANCE' THEN 1 ELSE 0 END), 0)::int AS "advanceCount",
      COUNT(s."id")::int AS "totalSlips",
      MAX(s."slipDate") AS "latestSlipDate"
    FROM "Employee" e
    INNER JOIN "Outlet" o ON o."id" = e."outletId"
    LEFT JOIN "Slip" s ON s."employeeId" = e."id"
    WHERE ${whereClause}
    GROUP BY e."id", o."name"
    ORDER BY e."name" ASC, e."empCode" ASC
  `);

  return rows.map((row) => {
    const salaryCount = Number(row.salaryCount) || 0;
    const advanceCount = Number(row.advanceCount) || 0;
    const totalSlips = Number(row.totalSlips) || 0;
    return {
      id: row.id,
      empCode: row.empCode,
      name: row.name,
      outletId: row.outletId,
      isActive: row.isActive,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : new Date(row.createdAt).toISOString(),
      outlet: {
        id: row.outletId,
        name: row.outletName,
      },
      salaryCount,
      advanceCount,
      totalSlips,
      latestSlipDate: row.latestSlipDate
        ? row.latestSlipDate instanceof Date
          ? row.latestSlipDate.toISOString()
          : new Date(row.latestSlipDate).toISOString()
        : null,
    };
  });
}
