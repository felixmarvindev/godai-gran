import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../index.js";
import { createUssdEntryResolver } from "./ussd-entry-resolver.js";
import { EnrolmentUssdHandler } from "./enrolment/enrolment-handler.js";
import { MainMenuUssdHandler } from "./main-menu/main-menu-handler.js";
import { UssdEngine } from "./ussd-engine.js";
import { MemoryUssdSessionStore } from "./ussd-session-store.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-entry",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

const emptyEnrolmentLookup = {
  getActiveEnrolment: vi.fn().mockResolvedValue(null),
};

describe("createUssdEntryResolver", () => {
  it("routes unknown MSISDN to registration screen 1", async () => {
    const resolver = createUssdEntryResolver(
      { findByMsisdn: vi.fn().mockResolvedValue(null) },
      emptyEnrolmentLookup
    );

    const session = await resolver.resolve(inbound());

    expect(session.flow).toBe("registration");
    expect(session.screen).toBe(1);
    expect(session.userId).toBeNull();
  });

  it("routes registered user without enrolment to enrolment flow", async () => {
    const resolver = createUssdEntryResolver(
      { findByMsisdn: vi.fn().mockResolvedValue({ id: "user-42" }) },
      emptyEnrolmentLookup
    );

    const session = await resolver.resolve(inbound());

    expect(session.flow).toBe("enrolment");
    expect(session.screen).toBe(1);
    expect(session.userId).toBe("user-42");
  });

  it("routes registered user with active enrolment to main_menu", async () => {
    const resolver = createUssdEntryResolver(
      { findByMsisdn: vi.fn().mockResolvedValue({ id: "user-42" }) },
      {
        getActiveEnrolment: vi.fn().mockResolvedValue({
          courseTitle: "Commercial Avocado Farming",
          currentWeek: 1,
          currentLesson: 1,
          totalLessons: 50,
        }),
      }
    );

    const session = await resolver.resolve(inbound());

    expect(session.flow).toBe("main_menu");
    expect(session.userId).toBe("user-42");
    expect(session.context.courseTitle).toBe("Commercial Avocado Farming");
  });
});

describe("entry resolver with handlers", () => {
  it("shows enrolment category menu for registered user", async () => {
    const sessions = new MemoryUssdSessionStore();
    const catalog = {
      listCategories: vi.fn().mockResolvedValue([{ name: "Horticulture" }]),
      formatCategoryMenu: vi.fn().mockReturnValue("Select category:\n1. Horticulture"),
      listCoursesInCategory: vi.fn().mockResolvedValue([]),
      formatCourseMenu: vi.fn().mockReturnValue(""),
      getCourseDetail: vi.fn().mockResolvedValue(null),
    };
    const engine = new UssdEngine({
      sessions,
      entryResolver: createUssdEntryResolver(
        { findByMsisdn: vi.fn().mockResolvedValue({ id: "user-42" }) },
        emptyEnrolmentLookup
      ),
      handlers: [new EnrolmentUssdHandler(catalog, { enrol: vi.fn() }), new MainMenuUssdHandler()],
    });

    const response = await engine.handle(inbound());

    expect(response.message).toContain("Horticulture");
    expect(response.continueSession).toBe(true);
  });
});
