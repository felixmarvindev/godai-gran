import { SignJWT, jwtVerify } from "jose";
import { UnauthorizedError } from "../errors.js";

export type TokenPurpose = "access" | "registration";

export interface AuthTokenPayload {
  sub: string;
  msisdn: string;
  purpose: TokenPurpose;
}

export interface AuthTokenResult {
  token: string;
  expiresIn: number;
}

const ACCESS_TTL_SECONDS = 7 * 24 * 60 * 60;
const REGISTRATION_TTL_SECONDS = 15 * 60;

export class JwtService {
  private readonly secret: Uint8Array;

  constructor(jwtSecret: string) {
    this.secret = new TextEncoder().encode(jwtSecret);
  }

  async issueAccessToken(userId: string, msisdn: string): Promise<AuthTokenResult> {
    return this.sign({ sub: userId, msisdn, purpose: "access" }, ACCESS_TTL_SECONDS);
  }

  async issueRegistrationToken(msisdn: string): Promise<AuthTokenResult> {
    return this.sign({ sub: msisdn, msisdn, purpose: "registration" }, REGISTRATION_TTL_SECONDS);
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
  ): Promise<AuthTokenResult> {
    const token = await new SignJWT({
      msisdn: payload.msisdn,
      purpose: payload.purpose,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.sub)
      .setIssuedAt()
      .setExpirationTime(`${expiresInSeconds}s`)
      .sign(this.secret);

    return { token, expiresIn: expiresInSeconds };
  }
}
