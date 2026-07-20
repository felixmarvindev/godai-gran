import { describe, expect, it, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { IdentityService, JwtService } from "@godai/platform-kernel";
import type { EnrolmentService } from "@godai/gran";
import { createConsoleAssistedRegisterRouter } from "./console-assisted-register.js";
import { errorHandler } from "../middleware/error-handler.js";

describe("console assisted registration (S10-05 / TC-27)", () => {
  const agentJwt = {
    verifyToken: vi.fn().mockResolvedValue({
      sub: "agent-1",
      msisdn: "+254700000088",
      purpose: "access",
      role: "field_agent",
    }),
  } as unknown as JwtService;

  beforeEach(() => {
    vi.clearAllMocks();
    (agentJwt.verifyToken as ReturnType<typeof vi.fn>).mockResolvedValue({
      sub: "agent-1",
      msisdn: "+254700000088",
      purpose: "access",
      role: "field_agent",
    });
  });

  it("registers learner with OTP ownership, enrols, and assigns cohort", async () => {
    const identity = {
      verifyOtp: vi.fn().mockResolvedValue({ purpose: "registration", token: "reg" }),
      register: vi.fn().mockResolvedValue({
        id: "learner-1",
        msisdn: "+254711000001",
        fullName: "Jane Farmer",
        registrationChannel: "field_agent",
      }),
      recordAgentVouch: vi.fn(),
    } as unknown as IdentityService;

    const enrolmentService = {
      enrol: vi.fn().mockResolvedValue({ id: "enr-1" }),
    } as unknown as EnrolmentService;

    const prisma = {
      course: {
        findFirst: vi.fn().mockResolvedValue({ id: "course-1" }),
      },
      agentLearner: {
        upsert: vi.fn().mockResolvedValue({ id: "al-1" }),
      },
    } as unknown as PrismaClient;

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/console",
      createConsoleAssistedRegisterRouter({
        prisma,
        jwtService: agentJwt,
        identity,
        enrolmentService,
        nodeEnv: "test",
      })
    );
    app.use(errorHandler);

    const res = await request(app)
      .post("/v1/console/assisted-register")
      .set("Authorization", "Bearer agent-tok")
      .send({
        msisdn: "+254711000001",
        otp: "1234",
        fullName: "Jane Farmer",
        nationalId: "12345678",
        countyId: 21,
        userType: "smallholder",
        whatsappOptedIn: true,
        consentAck: true,
      })
      .expect(201);

    expect(res.body).toMatchObject({
      userId: "learner-1",
      registrationChannel: "field_agent",
      enrolmentId: "enr-1",
      cohortAssigned: true,
    });
    expect(identity.register).toHaveBeenCalledWith(
      expect.objectContaining({
        registrationChannel: "field_agent",
        msisdn: "+254711000001",
      }),
      "+254711000001"
    );
    expect(prisma.agentLearner.upsert).toHaveBeenCalled();
    expect(enrolmentService.enrol).toHaveBeenCalledWith("learner-1", "course-1");
  });

  it("batch returns partial success (co-op list)", async () => {
    const identity = {
      verifyOtp: vi
        .fn()
        .mockResolvedValueOnce({ purpose: "registration" })
        .mockRejectedValueOnce(new Error("Invalid or expired OTP")),
      register: vi.fn().mockResolvedValue({
        id: "learner-1",
        msisdn: "+254711000001",
        fullName: "Jane",
        registrationChannel: "field_agent",
      }),
    } as unknown as IdentityService;

    const enrolmentService = {
      enrol: vi.fn().mockResolvedValue({ id: "enr-1" }),
    } as unknown as EnrolmentService;

    const prisma = {
      course: { findFirst: vi.fn().mockResolvedValue({ id: "course-1" }) },
      agentLearner: { upsert: vi.fn().mockResolvedValue({}) },
    } as unknown as PrismaClient;

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/console",
      createConsoleAssistedRegisterRouter({
        prisma,
        jwtService: agentJwt,
        identity,
        enrolmentService,
        nodeEnv: "test",
      })
    );
    app.use(errorHandler);

    const learner = {
      otp: "1234",
      fullName: "Jane",
      nationalId: "11111111",
      countyId: 21,
      userType: "smallholder",
      consentAck: true as const,
    };

    const res = await request(app)
      .post("/v1/console/assisted-register/batch")
      .set("Authorization", "Bearer agent-tok")
      .send({
        learners: [
          { ...learner, msisdn: "+254711000001" },
          { ...learner, msisdn: "+254711000002", nationalId: "22222222" },
        ],
      })
      .expect(207);

    expect(res.body.succeeded).toBe(1);
    expect(res.body.failed).toBe(1);
  });

  it("records field_agent_vouch recovery log", async () => {
    const identity = {
      recordAgentVouch: vi.fn().mockResolvedValue({
        id: "irl-1",
        userId: "learner-1",
        agentId: "agent-1",
        method: "field_agent_vouch",
        verifiedAt: new Date(),
      }),
    } as unknown as IdentityService;

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/console",
      createConsoleAssistedRegisterRouter({
        prisma: {} as PrismaClient,
        jwtService: agentJwt,
        identity,
        enrolmentService: {} as EnrolmentService,
        nodeEnv: "test",
      })
    );
    app.use(errorHandler);

    const res = await request(app)
      .post("/v1/console/identity-recovery/vouch")
      .set("Authorization", "Bearer agent-tok")
      .send({ userId: "learner-1" })
      .expect(201);

    expect(res.body.recovery.method).toBe("field_agent_vouch");
    expect(identity.recordAgentVouch).toHaveBeenCalledWith({
      userId: "learner-1",
      agentId: "agent-1",
    });
  });
});
