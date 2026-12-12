import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import {
  canAccessOutlet,
  requireApiAuth,
  requireMasterApiAuth,
} from "@/lib/auth";
import {
  buildEmployeeFolderName,
  syncEmployeeDriveFolder,
  trashDriveFile,
} from "@/lib/googleDrive";
import { prisma } from "@/lib/prisma";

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
  const filterByType = typeParam === "SALARY" || typeParam === "ADVANCE";
  const filterByMonth = /^\d{4}-\d{2}$/.test(monthParam);
  const canDeleteSlips = user.role === "MASTER";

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
      canDelete: canDeleteSlips,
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const [auth, { id }] = await Promise.all([
    requireMasterApiAuth(),
    context.params,
  ]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    empCode?: unknown;
    outletId?: unknown;
  } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const existing = await prisma.employee.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      empCode: true,
      outletId: true,
      driveFolderId: true,
      outlet: { select: { id: true, name: true } },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  const nextName =
    body.name !== undefined ? String(body.name).trim() : existing.name;
  const nextEmpCode =
    body.empCode !== undefined ? String(body.empCode).trim() : existing.empCode;
  const nextOutletId =
    body.outletId !== undefined
      ? String(body.outletId).trim()
      : existing.outletId;

  if (!nextName || !nextEmpCode || !nextOutletId) {
    return NextResponse.json(
      { error: "Employee name, ID, and outlet are required." },
      { status: 400 }
    );
  }

  if (nextName.length > 100 || nextEmpCode.length > 32) {
    return NextResponse.json(
      { error: "Employee name or ID is too long." },
      { status: 400 }
    );
  }

  const outletChanged = nextOutletId !== existing.outletId;
  const codeChanged =
    nextEmpCode.toLowerCase() !== existing.empCode.toLowerCase();
  const nameChanged = nextName !== existing.name;

  const [targetOutlet, dup] = await Promise.all([
    outletChanged
      ? prisma.outlet.findUnique({
          where: { id: nextOutletId },
          select: { id: true, name: true, driveFolderId: true },
        })
      : Promise.resolve(null),
    outletChanged || codeChanged
      ? prisma.employee.findFirst({
          where: {
            outletId: nextOutletId,
            empCode: { equals: nextEmpCode, mode: "insensitive" },
            NOT: { id: existing.id },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  if (outletChanged && !targetOutlet) {
    return NextResponse.json(
      { error: "Selected outlet not found." },
      { status: 404 }
    );
  }

  if (dup) {
    const outletName = targetOutlet?.name ?? existing.outlet.name;
    return NextResponse.json(
      {
        error: `Employee ID #${nextEmpCode} already exists in ${outletName}.`,
      },
      { status: 409 }
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (outletChanged) {
        await tx.slip.updateMany({
          where: { employeeId: id },
          data: { outletId: nextOutletId },
        });
      }

      return tx.employee.update({
        where: { id },
        data: {
          name: nextName,
          empCode: nextEmpCode,
          outletId: nextOutletId,
        },
        select: {
          id: true,
          empCode: true,
          name: true,
          outletId: true,
          isActive: true,
          createdAt: true,
          outlet: { select: { id: true, name: true } },
        },
      });
    });

    if (
      existing.driveFolderId &&
      (nameChanged || codeChanged || outletChanged)
    ) {
      let shouldClearDriveCache = false;
      try {
        const res = await syncEmployeeDriveFolder({
          driveFolderId: existing.driveFolderId,
          newFolderName: buildEmployeeFolderName(nextEmpCode, nextName),
          ...(outletChanged && targetOutlet ? { targetOutlet } : {}),
        });
        shouldClearDriveCache = res.clearedCache;
      } catch {
        // If Drive move failed while outlet changed, clear cached folder IDs so future uploads go to the new outlet.
        shouldClearDriveCache = outletChanged;
      }

      if (shouldClearDriveCache) {
        await prisma.employee
          .update({
            where: { id },
            data: {
              driveFolderId: null,
              salaryFolderId: null,
              advanceFolderId: null,
            },
          })
          .catch(() => {});
      }
    }

    return NextResponse.json({ employee: updated });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const outletName = targetOutlet?.name ?? existing.outlet.name;
      return NextResponse.json(
        {
          error: `Employee ID #${nextEmpCode} already exists in ${outletName}.`,
        },
        { status: 409 }
      );
    }
    console.error("PATCH /api/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update employee details." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const [auth, { id }] = await Promise.all([
    requireMasterApiAuth(),
    context.params,
  ]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const employee = await prisma.employee.findUnique({
    where: { id },
    select: {
      id: true,
      driveFolderId: true,
      slips: {
        select: { driveFileId: true },
      },
    },
  });

  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  try {
    if (employee.driveFolderId) {
      await trashDriveFile(employee.driveFolderId);
    } else if (employee.slips.length > 0) {
      await Promise.all(
        employee.slips.map((s) => trashDriveFile(s.driveFileId))
      );
    }

    await prisma.employee.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete staff member and Google Drive records." },
      { status: 500 }
    );
  }
}
