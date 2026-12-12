import { NextResponse } from "next/server";
import { SlipType } from "@prisma/client";
import { metric } from "@vercel/functions";
import { canAccessOutlet, requireApiAuth } from "@/lib/auth";
import {
  buildSlipFileName,
  trashDriveFile,
  uploadSlipToDrive,
} from "@/lib/googleDrive";
import { prisma } from "@/lib/prisma";
import { getLiveIstDateString } from "@/lib/types";

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4MB limit
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function normalizeMimeType(rawType: string): string {
  const lower = rawType.toLowerCase().trim();
  if (lower === "image/jpg") return "image/jpeg";
  return lower;
}

function parseSlipDate(rawDate: string): Date | null {
  const trimmed = rawDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const [auth, formData] = await Promise.all([
    requireApiAuth(),
    request.formData(),
  ]);

  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { user } = auth;

  try {
    const employeeId = String(formData.get("employeeId") ?? "").trim();
    const rawType = String(formData.get("type") ?? "").trim().toUpperCase();
    const rawSlipDate = String(formData.get("slipDate") ?? "").trim();
    const rawNote = String(formData.get("note") ?? "").trim();
    const fileEntry = formData.get("file");

    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee is required." },
        { status: 400 }
      );
    }

    if (rawType !== "SALARY" && rawType !== "ADVANCE") {
      return NextResponse.json(
        { error: "Slip type must be SALARY or ADVANCE." },
        { status: 400 }
      );
    }
    const slipType: SlipType = rawType;

    // Master Admin can choose a slip date; common outlet users are strictly locked to today's live IST date.
    const liveDateStr = getLiveIstDateString();
    let slipDate: Date;
    if (user.role === "MASTER" && rawSlipDate) {
      const parsed = parseSlipDate(rawSlipDate);
      if (!parsed) {
        return NextResponse.json(
          { error: "Please select a valid slip date (YYYY-MM-DD)." },
          { status: 400 }
        );
      }
      slipDate = parsed;
    } else {
      slipDate = new Date(`${liveDateStr}T00:00:00.000Z`);
    }

    if (!(fileEntry instanceof File) || fileEntry.size === 0) {
      return NextResponse.json(
        { error: "Please select an image or PDF file to upload." },
        { status: 400 }
      );
    }

    if (fileEntry.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 4MB maximum upload limit." },
        { status: 400 }
      );
    }

    const mimeType = normalizeMimeType(fileEntry.type);
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Only JPEG, PNG, WEBP images and PDFs are allowed.",
        },
        { status: 400 }
      );
    }

    if (rawNote.length > 200) {
      return NextResponse.json(
        { error: "Note must be 200 characters or fewer." },
        { status: 400 }
      );
    }

    const [employee, arrayBuffer] = await Promise.all([
      prisma.employee.findUnique({
        where: { id: employeeId },
        select: {
          id: true,
          empCode: true,
          name: true,
          outletId: true,
          driveFolderId: true,
          salaryFolderId: true,
          advanceFolderId: true,
          outlet: {
            select: {
              id: true,
              name: true,
              driveFolderId: true,
            },
          },
        },
      }),
      fileEntry.arrayBuffer(),
    ]);

    if (!employee) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    if (!canAccessOutlet(user, employee.outletId)) {
      return NextResponse.json(
        { error: "Forbidden: You cannot upload slips for this outlet." },
        { status: 403 }
      );
    }

    const fileName = buildSlipFileName({
      slipDate,
      type: slipType,
      empCode: employee.empCode,
      employeeName: employee.name,
      mimeType,
    });

    const buffer = Buffer.from(arrayBuffer);

    const { driveFileId } = await uploadSlipToDrive({
      employee,
      slipType,
      fileName,
      mimeType,
      buffer,
    });

    try {
      const createdSlip = await prisma.slip.create({
        data: {
          employeeId: employee.id,
          outletId: employee.outletId,
          type: slipType,
          slipDate,
          note: rawNote || null,
          driveFileId,
          fileName,
          mimeType,
          fileSize: buffer.byteLength,
          uploadedById: user.id,
        },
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
      });

      metric("slips.upload", 1, { outcome: "success", slip_type: slipType });
      return NextResponse.json(
        {
          slip: {
            ...createdSlip,
            slipDate: createdSlip.slipDate.toISOString(),
            createdAt: createdSlip.createdAt.toISOString(),
            canDelete: user.role === "MASTER",
          },
        },
        { status: 201 }
      );
    } catch (dbError) {
      await trashDriveFile(driveFileId).catch(() => {});
      throw dbError;
    }
  } catch (error) {
    console.error("POST /api/slips error:", error);
    metric("slips.upload", 1, { outcome: "error" });
    const message =
      error instanceof Error && error.message.includes("Google Drive")
        ? error.message
        : "Failed to upload slip to Google Drive. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    metric("slips.upload_duration_ms", performance.now() - startedAt);
  }
}
