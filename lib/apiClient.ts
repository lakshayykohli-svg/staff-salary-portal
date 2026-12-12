export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Wrapper around fetch that automatically redirects to /login when the backend
 * returns 401 (e.g. session expired or Master Admin revoked user access).
 */
export async function apiFetch<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    credentials: "same-origin",
  });

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson
    ? ((await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null)
    : null;

  if (response.status === 401) {
    const code = typeof payload?.code === "string" ? payload.code : undefined;
    if (typeof window !== "undefined") {
      window.location.href = code === "REVOKED" ? "/login?revoked=1" : "/login";
    }
    throw new ApiError(
      typeof payload?.error === "string" ? payload.error : "Unauthorized",
      401,
      code
    );
  }

  if (response.status === 413) {
    throw new ApiError(
      "File is too large for upload (max 4MB). Please choose a smaller file.",
      413
    );
  }

  if (!response.ok) {
    throw new ApiError(
      typeof payload?.error === "string"
        ? payload.error
        : `Request failed with status ${response.status}`,
      response.status,
      typeof payload?.code === "string" ? payload.code : undefined
    );
  }

  return payload as T;
}
