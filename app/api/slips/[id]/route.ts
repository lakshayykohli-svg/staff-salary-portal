import { NextResponse } from "next/server";
import { requireMasterApiAuth } from "@/lib/auth";
import { trashDriveFile } from "@/lib/googleDrive";
import { prisma } from "@/lib/prisma";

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

  const slip = await prisma.slip.findUnique({
    where: { id },
    select: {
      id: true,
      driveFileId: true,
    },
  });

  if (!slip) {
    return NextResponse.json({ error: "Slip not found." }, { status: 404 });
  }

  try {
    await trashDriveFile(slip.driveFileId);
    await prisma.slip.delete({ where: { id: slip.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/slips/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete slip from Google Drive." },
      { status: 500 }
    );
  }
}
