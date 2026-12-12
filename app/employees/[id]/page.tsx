import { notFound, redirect } from "next/navigation";
import { canAccessOutlet, requirePageAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SlipItem } from "@/lib/types";
import { EmployeeDetailClient } from "@/components/EmployeeDetailClient";

export const dynamic = "force-dynamic";

const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageAuth();
  const { id } = await params;

  const employee = await prisma.employee.findUnique({
    where: { id },
    select: {
      id: true,
      empCode: true,
      name: true,
      outletId: true,
      outlet: { select: { id: true, name: true } },
    },
  });

  if (!employee) {
    notFound();
  }

  if (!canAccessOutlet(user, employee.outletId)) {
    redirect("/");
  }

  const slips = await prisma.slip.findMany({
    where: { employeeId: id },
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
  });

  let salaryCount = 0;
  let advanceCount = 0;
  const monthSet = new Set<string>();
  const now = Date.now();

  const initialSlips: SlipItem[] = slips.map((slip) => {
    if (slip.type === "SALARY") salaryCount += 1;
    if (slip.type === "ADVANCE") advanceCount += 1;
    const slipIso = slip.slipDate.toISOString();
    monthSet.add(slipIso.slice(0, 7));

    return {
      ...slip,
      slipDate: slipIso,
      createdAt: slip.createdAt.toISOString(),
      canDelete:
        user.role === "MASTER" ||
        (slip.uploadedById === user.id &&
          now - slip.createdAt.getTime() <= DELETE_WINDOW_MS),
    };
  });

  return (
    <EmployeeDetailClient
      user={{
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        outletIds: user.outletIds,
        outlets: user.outlets,
      }}
      employee={employee}
      initialSlips={initialSlips}
      initialCounts={{
        all: salaryCount + advanceCount,
        salary: salaryCount,
        advance: advanceCount,
      }}
      initialAvailableMonths={Array.from(monthSet)}
    />
  );
}
