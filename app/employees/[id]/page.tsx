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
  const [user, { id }] = await Promise.all([requirePageAuth(), params]);

  const employee = await prisma.employee.findUnique({
    where: { id },
    select: {
      id: true,
      empCode: true,
      name: true,
      outletId: true,
      outlet: { select: { id: true, name: true } },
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
    notFound();
  }

  if (!canAccessOutlet(user, employee.outletId)) {
    redirect("/");
  }

  const now = Date.now();
  const initialSlips: SlipItem[] = employee.slips.map((slip) => ({
    ...slip,
    slipDate: slip.slipDate.toISOString(),
    createdAt: slip.createdAt.toISOString(),
    canDelete:
      user.role === "MASTER" ||
      (slip.uploadedById === user.id &&
        now - slip.createdAt.getTime() <= DELETE_WINDOW_MS),
  }));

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
      employee={{
        id: employee.id,
        empCode: employee.empCode,
        name: employee.name,
        outletId: employee.outletId,
        outlet: employee.outlet,
      }}
      initialSlips={initialSlips}
    />
  );
}
