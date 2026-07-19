const TOKEN_KEY = "gran_admin_access_token";
const DISPATCH_KEY = "gran_admin_dispatch_key";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

export function getDispatchKey(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(DISPATCH_KEY) ?? "";
}

export function setDispatchKey(key: string): void {
  if (!key.trim()) {
    window.localStorage.removeItem(DISPATCH_KEY);
    return;
  }
  window.localStorage.setItem(DISPATCH_KEY, key.trim());
}

export function clearSession(): void {
  clearAccessToken();
  window.localStorage.removeItem(DISPATCH_KEY);
}

/** Decode JWT payload (no verify — API enforces). Used for login UX gate. */
export function readTokenClaims(token: string): {
  purpose?: string;
  role?: string;
} | null {
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) return null;
  try {
    const json = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as { purpose?: string; role?: string };
  } catch {
    return null;
  }
}

/** Admin console accepts only access JWTs with role=admin. */
export function assertAdminAccessToken(token: string): void {
  const claims = readTokenClaims(token);
  if (!claims || claims.purpose !== "access" || claims.role !== "admin") {
    throw new Error("Admin role required. Sign in with an admin userType account.");
  }
}
