import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { IdentityService, JwtService } from "@godai/platform-kernel";
import { createUsersRouter } from "./users.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(identity: IdentityService, jwtService: JwtService) {
  const app = express();
  app.use(express.json());
  app.use("/v1/users", createUsersRouter(identity, jwtService));
  app.use(errorHandler);
  return app;
}

const profile = {
  id: "user-1",
  msisdn: "+254712345678",
  fullName: "Jane Farmer",
  nationalId: "12345678",
  countyId: 1,
  userType: "smallholder",
  isVerified: true,
  registrationChannel: "web",
  createdAt: new Date("2026-07-19T00:00:00.000Z"),
};

describe("GET /v1/users/:msisdn (S8-03)", () => {
  it("returns 401 without bearer token", async () => {
    const identity = { getByMsisdn: vi.fn() } as unknown as IdentityService;
    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    const app = buildApp(identity, jwtService);

    await request(app).get("/v1/users/%2B254712345678").expect(401);
    expect(identity.getByMsisdn).not.toHaveBeenCalled();
  });

  it("returns 200 for self-lookup", async () => {
    const identity = {
      getByMsisdn: vi.fn().mockResolvedValue(profile),
    } as unknown as IdentityService;
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "user-1",
        msisdn: "+254712345678",
        purpose: "access",
        role: "smallholder",
      }),
    } as unknown as JwtService;

    const app = buildApp(identity, jwtService);
    const res = await request(app)
      .get("/v1/users/%2B254712345678")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.id).toBe("user-1");
    expect(identity.getByMsisdn).toHaveBeenCalledWith("+254712345678");
  });

  it("returns 403 when learner looks up another MSISDN", async () => {
    const identity = { getByMsisdn: vi.fn() } as unknown as IdentityService;
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "user-1",
        msisdn: "+254712345678",
        purpose: "access",
        role: "smallholder",
      }),
    } as unknown as JwtService;

    const app = buildApp(identity, jwtService);
    const res = await request(app)
      .get("/v1/users/%2B254700000099")
      .set("Authorization", "Bearer tok")
      .expect(403);

    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(identity.getByMsisdn).not.toHaveBeenCalled();
  });

  it("returns 200 when admin looks up another MSISDN", async () => {
    const identity = {
      getByMsisdn: vi.fn().mockResolvedValue({ ...profile, msisdn: "+254700000099" }),
    } as unknown as IdentityService;
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "admin-1",
        msisdn: "+254711111111",
        purpose: "access",
        role: "admin",
      }),
    } as unknown as JwtService;

    const app = buildApp(identity, jwtService);
    await request(app)
      .get("/v1/users/%2B254700000099")
      .set("Authorization", "Bearer admin-tok")
      .expect(200);

    expect(identity.getByMsisdn).toHaveBeenCalledWith("+254700000099");
  });
});
