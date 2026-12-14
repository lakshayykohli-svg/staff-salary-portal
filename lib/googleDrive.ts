import { Readable } from "node:stream";
import { google, type drive_v3 } from "googleapis";
import { metric } from "@vercel/functions";
import type { SlipType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const ROOT_FOLDER_NAME = "Staff_Salary_Portal";
const ROOT_CONFIG_KEY = "DRIVE_ROOT_FOLDER_ID";
const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const globalForDrive = globalThis as unknown as {
  driveClient?: drive_v3.Drive;
  rootFolderIdCache?: string;
};

function getDriveClient(): drive_v3.Drive {
  if (globalForDrive.driveClient) {
    return globalForDrive.driveClient;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Google Drive OAuth2 credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN) are not fully configured."
    );
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  const client = google.drive({ version: "v3", auth: oauth2Client });
  globalForDrive.driveClient = client;
  return client;
}

function isDriveNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const maybeErr = error as { code?: number; status?: number; response?: { status?: number } };
  const status = maybeErr.code ?? maybeErr.status ?? maybeErr.response?.status;
  return status === 404;
}

function sanitizeSegment(raw: string): string {
  return (
    raw
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, "_")
      .replace(/^_+|_+$/g, "") || "Unknown"
  );
}

export function buildEmployeeFolderName(empCode: string, name: string): string {
  return `${sanitizeSegment(empCode)}_${sanitizeSegment(name)}`;
}

function escapeDriveQueryString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function buildSlipFileName(params: {
  slipDate: Date;
  type: SlipType;
  empCode: string;
  employeeName: string;
  mimeType: string;
}): string {
  const datePart = params.slipDate.toISOString().slice(0, 10);
  const typeLabel =
    params.type === "SALARY"
      ? "Salary"
      : params.type === "ADVANCE"
        ? "Advance"
        : "Slip";
  const codePart = sanitizeSegment(params.empCode);
  const namePart = sanitizeSegment(params.employeeName);
  const ext = MIME_EXTENSIONS[params.mimeType] ?? "bin";
  return `${datePart}_${typeLabel}_${codePart}_${namePart}.${ext}`;
}

async function isFolderValid(drive: drive_v3.Drive, folderId: string): Promise<boolean> {
  try {
    const res = await drive.files.get({
      fileId: folderId,
      fields: "id, trashed, mimeType",
    });
    return Boolean(
      res.data.id && !res.data.trashed && res.data.mimeType === FOLDER_MIME_TYPE
    );
  } catch (error) {
    if (isDriveNotFoundError(error)) {
      return false;
    }
    throw error;
  }
}

async function findNonTrashedFolder(
  drive: drive_v3.Drive,
  name: string,
  parentId?: string
): Promise<string | null> {
  const escapedName = escapeDriveQueryString(name);
  const parentClause = parentId
    ? `'${escapeDriveQueryString(parentId)}' in parents and `
    : "";
  const query = `${parentClause}name = '${escapedName}' and mimeType = '${FOLDER_MIME_TYPE}' and trashed = false`;

  const res = await drive.files.list({
    q: query,
    fields: "files(id, name)",
    pageSize: 1,
    spaces: "drive",
  });

  return res.data.files?.[0]?.id ?? null;
}

async function createFolder(
  drive: drive_v3.Drive,
  name: string,
  parentId?: string
): Promise<string> {
  const res = await drive.files.create({
    requestBody: {
      name,
      mimeType: FOLDER_MIME_TYPE,
      ...(parentId ? { parents: [parentId] } : {}),
    },
    fields: "id",
  });

  if (!res.data.id) {
    throw new Error(`Google Drive did not return an ID when creating folder '${name}'.`);
  }
  return res.data.id;
}

async function ensureChildFolder(
  drive: drive_v3.Drive,
  name: string,
  parentId: string,
  cachedFolderId: string | null,
  forceVerify: boolean
): Promise<{ folderId: string; changed: boolean }> {
  if (cachedFolderId && (!forceVerify || (await isFolderValid(drive, cachedFolderId)))) {
    return { folderId: cachedFolderId, changed: false };
  }

  const existingId = await findNonTrashedFolder(drive, name, parentId);
  if (existingId) {
    return { folderId: existingId, changed: existingId !== cachedFolderId };
  }

  const createdId = await createFolder(drive, name, parentId);
  return { folderId: createdId, changed: true };
}

async function ensureRootFolder(
  drive: drive_v3.Drive,
  forceVerify: boolean
): Promise<string> {
  if (!forceVerify && globalForDrive.rootFolderIdCache) {
    return globalForDrive.rootFolderIdCache;
  }

  const config = await prisma.portalConfig.findUnique({
    where: { key: ROOT_CONFIG_KEY },
    select: { value: true },
  });

  if (config?.value && (!forceVerify || (await isFolderValid(drive, config.value)))) {
    globalForDrive.rootFolderIdCache = config.value;
    return config.value;
  }

  const existingRootId = await findNonTrashedFolder(drive, ROOT_FOLDER_NAME);
  const rootId = existingRootId ?? (await createFolder(drive, ROOT_FOLDER_NAME));

  await prisma.portalConfig.upsert({
    where: { key: ROOT_CONFIG_KEY },
    update: { value: rootId },
    create: { key: ROOT_CONFIG_KEY, value: rootId },
  });

  globalForDrive.rootFolderIdCache = rootId;
  return rootId;
}

export interface DriveEmployeeTarget {
  id: string;
  empCode: string;
  name: string;
  driveFolderId: string | null;
  salaryFolderId: string | null;
  advanceFolderId: string | null;
  outlet: {
    id: string;
    name: string;
    driveFolderId: string | null;
  };
}

async function resolveAndCacheTargetFolder(
  drive: drive_v3.Drive,
  employee: DriveEmployeeTarget,
  slipType: SlipType,
  forceVerify: boolean
): Promise<string> {
  const rootFolderId = await ensureRootFolder(drive, forceVerify);

  const outletRes = await ensureChildFolder(
    drive,
    employee.outlet.name,
    rootFolderId,
    employee.outlet.driveFolderId,
    forceVerify
  );
  if (outletRes.changed) {
    await prisma.outlet.update({
      where: { id: employee.outlet.id },
      data: { driveFolderId: outletRes.folderId },
    });
    employee.outlet.driveFolderId = outletRes.folderId;
  }

  const employeeFolderName = buildEmployeeFolderName(employee.empCode, employee.name);
  const empRes = await ensureChildFolder(
    drive,
    employeeFolderName,
    outletRes.folderId,
    employee.driveFolderId,
    forceVerify
  );

  // Unified SLIP uploads go straight into the employee's folder (<EmpCode>_<Name>).
  if (slipType === "SLIP") {
    if (empRes.changed) {
      await prisma.employee.update({
        where: { id: employee.id },
        data: { driveFolderId: empRes.folderId },
      });
    }
    return empRes.folderId;
  }

  const typeFolderName = slipType === "SALARY" ? "Salary" : "Advance";
  const cachedTypeFolderId =
    slipType === "SALARY" ? employee.salaryFolderId : employee.advanceFolderId;

  const typeRes = await ensureChildFolder(
    drive,
    typeFolderName,
    empRes.folderId,
    cachedTypeFolderId,
    forceVerify
  );

  if (empRes.changed || typeRes.changed) {
    await prisma.employee.update({
      where: { id: employee.id },
      data: {
        ...(empRes.changed ? { driveFolderId: empRes.folderId } : {}),
        ...(typeRes.changed
          ? slipType === "SALARY"
            ? { salaryFolderId: typeRes.folderId }
            : { advanceFolderId: typeRes.folderId }
          : {}),
      },
    });
  }

  return typeRes.folderId;
}

async function uploadFileToFolder(
  drive: drive_v3.Drive,
  folderId: string,
  fileName: string,
  mimeType: string,
  buffer: Buffer
): Promise<string> {
  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [folderId],
    },
    media: {
      mimeType,
      body: Readable.from(buffer),
    },
    fields: "id",
  });

  if (!res.data.id) {
    throw new Error("Google Drive did not return a file ID after upload.");
  }
  return res.data.id;
}

/**
 * Uploads a slip file to Google Drive under:
 * Staff_Salary_Portal / <Outlet> / <EmpCode>_<Name> / <Salary|Advance> / <fileName>
 *
 * Uses cached folder IDs so repeat uploads perform only 1 Google Drive API call.
 * Uses optimistic path when initializing missing folders, and verifies/recreates on 404.
 */
export async function uploadSlipToDrive(params: {
  employee: DriveEmployeeTarget;
  slipType: SlipType;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ driveFileId: string }> {
  const startedAt = performance.now();
  const drive = getDriveClient();
  const cachedTargetFolderId =
    params.slipType === "SALARY"
      ? params.employee.salaryFolderId
      : params.slipType === "ADVANCE"
        ? params.employee.advanceFolderId
        : params.employee.driveFolderId;

  try {
    if (cachedTargetFolderId) {
      try {
        const driveFileId = await uploadFileToFolder(
          drive,
          cachedTargetFolderId,
          params.fileName,
          params.mimeType,
          params.buffer
        );
        metric("drive.upload", 1, { outcome: "success", cache: "hit" });
        return { driveFileId };
      } catch (error) {
        if (!isDriveNotFoundError(error)) {
          throw error;
        }
      }
    }

    try {
      const folderId = await resolveAndCacheTargetFolder(
        drive,
        params.employee,
        params.slipType,
        false
      );
      const driveFileId = await uploadFileToFolder(
        drive,
        folderId,
        params.fileName,
        params.mimeType,
        params.buffer
      );
      metric("drive.upload", 1, { outcome: "success", cache: "miss" });
      return { driveFileId };
    } catch (error) {
      if (!isDriveNotFoundError(error)) {
        throw error;
      }
      // Self-heal if any cached parent folder (root/outlet/employee) was deleted in Drive.
      globalForDrive.rootFolderIdCache = undefined;
      const folderId = await resolveAndCacheTargetFolder(
        drive,
        params.employee,
        params.slipType,
        true
      );
      const driveFileId = await uploadFileToFolder(
        drive,
        folderId,
        params.fileName,
        params.mimeType,
        params.buffer
      );
      metric("drive.upload", 1, { outcome: "success", cache: "healed" });
      return { driveFileId };
    }
  } catch (error) {
    metric("drive.upload", 1, { outcome: "error" });
    throw error;
  } finally {
    metric("drive.upload_duration_ms", performance.now() - startedAt);
  }
}

export async function getDriveFileStream(
  driveFileId: string
): Promise<{ stream: ReadableStream<Uint8Array>; contentLength?: string }> {
  const drive = getDriveClient();
  const res = await drive.files.get(
    { fileId: driveFileId, alt: "media" },
    { responseType: "stream" }
  );

  const nodeStream = res.data as unknown as Readable;
  const contentLength =
    typeof res.headers?.["content-length"] === "string"
      ? res.headers["content-length"]
      : undefined;

  const webStream = new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk: Buffer | Uint8Array) => {
        controller.enqueue(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
      });
      nodeStream.on("end", () => {
        controller.close();
      });
      nodeStream.on("error", (err) => {
        controller.error(err);
      });
    },
    cancel() {
      nodeStream.destroy();
    },
  });

  return { stream: webStream, contentLength };
}

export async function syncEmployeeDriveFolder(params: {
  driveFolderId: string;
  newFolderName: string;
  targetOutlet?: {
    id: string;
    name: string;
    driveFolderId: string | null;
  };
}): Promise<{ clearedCache: boolean }> {
  const drive = getDriveClient();
  try {
    if (params.targetOutlet) {
      const rootFolderId = await ensureRootFolder(drive, false);
      const outletRes = await ensureChildFolder(
        drive,
        params.targetOutlet.name,
        rootFolderId,
        params.targetOutlet.driveFolderId,
        false
      );
      if (outletRes.changed) {
        await prisma.outlet.update({
          where: { id: params.targetOutlet.id },
          data: { driveFolderId: outletRes.folderId },
        });
      }

      const fileMeta = await drive.files.get({
        fileId: params.driveFolderId,
        fields: "id, parents",
      });
      const currentParents = fileMeta.data.parents?.join(",") || "";

      await drive.files.update({
        fileId: params.driveFolderId,
        addParents: outletRes.folderId,
        ...(currentParents ? { removeParents: currentParents } : {}),
        requestBody: { name: params.newFolderName },
      });
    } else {
      await drive.files.update({
        fileId: params.driveFolderId,
        requestBody: { name: params.newFolderName },
      });
    }
    return { clearedCache: false };
  } catch (error) {
    if (isDriveNotFoundError(error)) {
      return { clearedCache: true };
    }
    throw error;
  }
}

export async function trashDriveFile(driveFileId: string): Promise<void> {
  const drive = getDriveClient();
  try {
    await drive.files.update({
      fileId: driveFileId,
      requestBody: { trashed: true },
    });
  } catch (error) {
    if (isDriveNotFoundError(error)) {
      return;
    }
    throw error;
  }
}
