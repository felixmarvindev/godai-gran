import { describe, expect, it, vi } from "vitest";
import { HELP_REPLY } from "@godai/gran";
import type { LlmClient } from "@godai/platform-kernel";
import {
  GranTutorService,
  parseTutorBetaAllowlist,
  parseTutorBetaEnabled,
  parseTutorBetaMaxUsers,
  TUTOR_OUT_OF_SCOPE_SENTINEL,
  TUTOR_QA_AUDIT_ACTION,
} from "./gran-tutor-service.js";

function createPrismaMock(overrides: {
  user?: { id: string; msisdn: string; whatsappOptedIn: boolean } | null;
  consent?: { id: string } | null;
  enrolment?: {
    id: string;
    courseId: string;
    currentWeek: number;
    currentLesson: number;
    course: { title: string };
  } | null;
  lessons?: Array<{
    id: string;
    lessonNumber: number;
    weekNumber: number;
    title: string;
    bodyText: string;
  }>;
}) {
  return {
    user: {
      findUnique: vi.fn(async () => overrides.user ?? null),
    },
    consentLog: {
      findFirst: vi.fn(async () => overrides.consent ?? null),
    },
    enrolment: {
      findFirst: vi.fn(async () => overrides.enrolment ?? null),
    },
    lesson: {
      findMany: vi.fn(async () => overrides.lessons ?? []),
    },
    auditEvent: {
      create: vi.fn(async () => ({ id: "audit-1" })),
    },
  };
}

describe("tutor beta env parsers", () => {
  it("parses kill switch", () => {
    expect(parseTutorBetaEnabled(undefined)).toBe(false);
    expect(parseTutorBetaEnabled("true")).toBe(true);
    expect(parseTutorBetaEnabled("1")).toBe(true);
    expect(parseTutorBetaEnabled("0")).toBe(false);
  });

  it("caps allowlist and max users at 10", () => {
    expect(parseTutorBetaAllowlist("+2541,+2542,+2543").length).toBe(3);
    expect(parseTutorBetaMaxUsers("99")).toBe(10);
    expect(parseTutorBetaMaxUsers("3")).toBe(3);
  });
});

describe("GranTutorService", () => {
  const baseUser = {
    id: "user-1",
    msisdn: "+254712345678",
    whatsappOptedIn: true,
  };
  const baseEnrolment = {
    id: "enr-1",
    courseId: "course-1",
    currentWeek: 1,
    currentLesson: 2,
    course: { title: "Avocado Farming" },
  };
  const lessons = [
    {
      id: "l1",
      lessonNumber: 1,
      weekNumber: 1,
      title: "Site selection",
      bodyText: "Choose well-drained soils for avocado trees.",
    },
    {
      id: "l2",
      lessonNumber: 2,
      weekNumber: 1,
      title: "Spacing",
      bodyText: "Plant avocado trees 8 to 10 metres apart.",
    },
  ];

  it("skips when kill switch is off", async () => {
    const prisma = createPrismaMock({});
    const llm: LlmClient = { complete: vi.fn() };
    const service = new GranTutorService(prisma as never, llm, {
      enabled: false,
      allowlistMsisdns: [],
      maxUsers: 10,
    });
    await expect(service.tryAnswer("+254712345678", "How far apart?")).resolves.toBeNull();
    expect(llm.complete).not.toHaveBeenCalled();
  });

  it("skips without tutor_beta consent", async () => {
    const prisma = createPrismaMock({ user: baseUser, consent: null });
    const llm: LlmClient = { complete: vi.fn() };
    const service = new GranTutorService(prisma as never, llm, {
      enabled: true,
      allowlistMsisdns: [],
      maxUsers: 10,
    });
    await expect(service.tryAnswer("+254712345678", "How far apart?")).resolves.toBeNull();
    expect(llm.complete).not.toHaveBeenCalled();
  });

  it("returns HELP for out-of-scope and logs audit", async () => {
    const prisma = createPrismaMock({
      user: baseUser,
      consent: { id: "c1" },
      enrolment: baseEnrolment,
      lessons,
    });
    const llm: LlmClient = {
      complete: vi.fn(async () => ({
        text: TUTOR_OUT_OF_SCOPE_SENTINEL,
        provider: "test",
        model: "test-model",
      })),
    };
    const service = new GranTutorService(prisma as never, llm, {
      enabled: true,
      allowlistMsisdns: [],
      maxUsers: 10,
    });
    const result = await service.tryAnswer("+254712345678", "What is bitcoin?");
    expect(result?.reply).toBe(HELP_REPLY);
    expect(prisma.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: TUTOR_QA_AUDIT_ACTION,
          payloadJson: expect.objectContaining({ grounded: false, reason: "out_of_scope" }),
        }),
      })
    );
  });

  it("returns grounded answer from corpus", async () => {
    const prisma = createPrismaMock({
      user: baseUser,
      consent: { id: "c1" },
      enrolment: baseEnrolment,
      lessons,
    });
    const llm: LlmClient = {
      complete: vi.fn(async (input) => {
        expect(input.user).toContain("8 to 10 metres");
        expect(input.user).toContain("lesson cursor 2");
        return {
          text: "Plant avocado trees 8 to 10 metres apart.",
          provider: "test",
          model: "test-model",
        };
      }),
    };
    const service = new GranTutorService(prisma as never, llm, {
      enabled: true,
      allowlistMsisdns: ["+254712345678"],
      maxUsers: 10,
    });
    const result = await service.tryAnswer("+254712345678", "How far apart should I plant?");
    expect(result?.reply).toContain("8 to 10 metres");
    expect(prisma.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: TUTOR_QA_AUDIT_ACTION,
          payloadJson: expect.objectContaining({ grounded: true }),
        }),
      })
    );
  });
});
