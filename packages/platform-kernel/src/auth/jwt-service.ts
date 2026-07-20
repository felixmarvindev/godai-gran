import { SignJWT, jwtVerify } from "jose";
import { UnauthorizedError } from "../errors.js";

export type TokenPurpose = "access" | "registration";

/** Mirrors Prisma `UserType` — carried on access JWTs as `role`. */
export type UserRole = "smallholder" | "commercial" | "agri_youth" | "field_agent" | "admin";

export const ADMIN_ROLE: UserRole = "admin";
export const FIELD_AGENT_ROLE: UserRole = "field_agent";

const USER_ROLES: readonly UserRole[] = [
  "smallholder",
  "commercial",
  "agri_youth",
  "field_agent",
  "admin",
] as const;

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export function isAdminRole(role: UserRole | undefined): boolean {
  return role === ADMIN_ROLE;
}

/** Admin console + field-agent cohort console (S10-04). */
export function isConsoleRole(role: UserRole | undefined): boolean {
  return role === ADMIN_ROLE || role === FIELD_AGENT_ROLE;
}

export function isFieldAgentRole(role: UserRole | undefined): boolean {
  return role === FIELD_AGENT_ROLE;
}

export interface AuthTokenPayload {
  sub: string;
  msisdn: string;
  purpose: TokenPurpose;
  /** Present on access tokens; derived from `users.user_type`. */
  role?: UserRole;
}

export interface AuthTokenResult {
  token: string;
  expiresIn: number;
  purpose: TokenPurpose;
  role?: UserRole;
}

const ACCESS_TTL_SECONDS = 7 * 24 * 60 * 60;
const REGISTRATION_TTL_SECONDS = 15 * 60;

export class JwtService {
  private readonly secret: Uint8Array;

  constructor(jwtSecret: string) {
    this.secret = new TextEncoder().encode(jwtSecret);
  }

  async issueAccessToken(userId: string, msisdn: string, role: UserRole): Promise<AuthTokenResult> {
    const result = await this.sign(
      { sub: userId, msisdn, purpose: "access", role },
      ACCESS_TTL_SECONDS
    );
    return { ...result, purpose: "access", role };
  }

  async issueRegistrationToken(msisdn: string): Promise<AuthTokenResult> {
    const result = await this.sign(
      { sub: msisdn, msisdn, purpose: "registration" },
      REGISTRATION_TTL_SECONDS
    );
    return { ...result, purpose: "registration" };
  }

  async verifyToken(token: string): Promise<AuthTokenPayload> {
    try {
      const { payload } = await jwtVerify(token, this.secret);
      const sub = payload.sub;
      const msisdn = payload.msisdn;
      const purpose = payload.purpose;

      if (typeof sub !== "string" || typeof msisdn !== "string") {
        throw new UnauthorizedError("Invalid token claims");
      }
      if (purpose !== "access" && purpose !== "registration") {
        throw new UnauthorizedError("Invalid token purpose");
      }

      if (purpose === "access") {
        if (!isUserRole(payload.role)) {
          throw new UnauthorizedError("Invalid token claims");
        }
        return { sub, msisdn, purpose, role: payload.role };
      }

      return { sub, msisdn, purpose };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError("Invalid or expired token");
    }
  }

  private async sign(
    payload: AuthTokenPayload,
    expiresInSeconds: number
  ): Promise<{ token: string; expiresIn: number }> {
    const claims: Record<string, string> = {
      msisdn: payload.msisdn,
      purpose: payload.purpose,
    };
    if (payload.role !== undefined) {
      claims.role = payload.role;
    }

    const token = await new SignJWT(claims)
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.sub)
      .setIssuedAt()
      .setExpirationTime(`${expiresInSeconds}s`)
      .sign(this.secret);

    return { token, expiresIn: expiresInSeconds };
  }
}
