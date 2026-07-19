import { getAccessToken, getDispatchKey } from "./session";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Browser calls same-origin `/backend/*` (Next rewrite → GRAN API). */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const token = getAccessToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const dispatchKey = getDispatchKey();
  if (dispatchKey) {
    headers.set("x-lesson-dispatch-key", dispatchKey);
  }

  const res = await fetch(`/backend${path}`, { ...init, headers });
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = text;
    }
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    if (typeof body === "object" && body !== null) {
      if (
        "error" in body &&
        typeof (body as { error: unknown }).error === "object" &&
        (body as { error: unknown }).error !== null &&
        "message" in (body as { error: { message?: unknown } }).error &&
        typeof (body as { error: { message: unknown } }).error.message === "string"
      ) {
        message = (body as { error: { message: string } }).error.message;
      } else if ("message" in body && typeof (body as { message: unknown }).message === "string") {
        message = (body as { message: string }).message;
      }
    }
    throw new ApiError(message, res.status, body);
  }

  return body as T;
}
