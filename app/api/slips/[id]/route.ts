import { NextResponse } from "next/server";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
import { trashDriveFile } from "@/lib/googleDrive";
import { prisma } from "@/lib/prisma";

const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user } = auth;
  const { id } = await context.params;

  const slip = await prisma.slip.findUnique({
    where: { id },
    select: {
      id: true,
      outletId: true,
      driveFileId: true,
      uploadedById: true,
      createdAt: true,
    },
  });

  if (!slip) {
    return NextResponse.json({ error: "Slip not found." }, { status: 404 });
  }

  if (!canAccessOutlet(user, slip.outletId)) {
    return NextResponse.json(
      { error: "Forbidden: You do not have access to this outlet." },
      { status: 403 }
    );
  }

  const isMaster = user.role === "MASTER";
  const isRecentUploader =
    slip.uploadedById === user.id &&
    Date.now() - slip.createdAt.getTime() <= DELETE_WINDOW_MS;

  if (!isMaster && !isRecentUploader) {
    return NextResponse.json(
      {
        error:
          "Forbidden: Only Master Admin or the original uploader (within 24 hours) can delete this slip.",
      },
      { status: 403 }
    );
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
