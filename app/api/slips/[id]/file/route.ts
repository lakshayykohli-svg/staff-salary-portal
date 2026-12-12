import { NextResponse } from "next/server";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
import { getDriveFileStream } from "@/lib/googleDrive";
import { prisma } from "@/lib/prisma";

function buildContentDisposition(fileName: string, download: boolean): string {
  const type = download ? "attachment" : "inline";
  const asciiSafe = fileName.replace(/["\\]/g, "_").replace(/[^\x20-\x7E]/g, "_");
  const encoded = encodeURIComponent(fileName);
  return `${type}; filename="${asciiSafe}"; filename*=UTF-8''${encoded}`;
}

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
  const download = searchParams.get("download") === "1";

  const slip = await prisma.slip.findUnique({
    where: { id },
    select: {
      id: true,
      outletId: true,
      driveFileId: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
    },
  });

  if (!slip) {
    return NextResponse.json({ error: "Slip not found." }, { status: 404 });
  }

  if (!canAccessOutlet(user, slip.outletId)) {
    return NextResponse.json(
      { error: "Forbidden: You do not have access to this file." },
      { status: 403 }
    );
  }

  try {
    const { stream, contentLength } = await getDriveFileStream(slip.driveFileId);
    const headers = new Headers({
      "Content-Type": slip.mimeType,
      "Content-Disposition": buildContentDisposition(slip.fileName, download),
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    });

    if (contentLength) {
      headers.set("Content-Length", contentLength);
    } else if (slip.fileSize > 0) {
      headers.set("Content-Length", String(slip.fileSize));
    }

    return new NextResponse(stream, {
      status: 200,
      headers,
    });
  } catch (error) {
    const status =
      error && typeof error === "object"
        ? ((error as { code?: number; status?: number; response?: { status?: number } }).code ??
          (error as { status?: number }).status ??
          (error as { response?: { status?: number } }).response?.status)
        : undefined;

    if (status === 404) {
      return NextResponse.json(
        { error: "Slip file could not be found in Google Drive." },
        { status: 404 }
      );
    }

    console.error("GET /api/slips/[id]/file error:", error);
    return NextResponse.json(
      { error: "Failed to stream slip file from Google Drive." },
      { status: 500 }
    );
  }
}
