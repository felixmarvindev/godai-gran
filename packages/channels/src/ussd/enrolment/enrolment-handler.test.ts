import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore, USSD_MENU_VERSION } from "../ussd-session-store.js";
import { createInitialEnrolmentSession, EnrolmentUssdHandler } from "./enrolment-handler.js";
import type { UssdEnrolmentCatalogPort, UssdEnrolmentServicePort } from "./enrolment-ports.js";
import { UssdEnrolmentError } from "./enrolment-ports.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-enrol",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

function createCatalog(overrides?: Partial<UssdEnrolmentCatalogPort>): UssdEnrolmentCatalogPort {
  const categories = [{ name: "Horticulture" }];
  const courses = [
    {
      id: "course-1",
      title: "Commercial Avocado Farming",
      listLabel: "Commercial Avocado Farming — 10 wks | Free",
    },
  ];
  const detailPrompt =
    "Commercial Avocado Farming\n10 weeks | 50 lessons | Free\n1. Enrol Now\n0. Back";

  return {
    listCategories: vi.fn().mockResolvedValue(categories),
    formatCategoryMenu: vi.fn().mockReturnValue("Select category:\n1. Horticulture"),
    listCoursesInCategory: vi.fn().mockResolvedValue(courses),
    formatCourseMenu: vi
      .fn()
      .mockReturnValue("Select course:\n1. Commercial Avocado Farming — 10 wks | Free"),
    getCourseDetail: vi.fn().mockResolvedValue({
      id: "course-1",
      title: "Commercial Avocado Farming",
      detailPrompt,
    }),
    ...overrides,
  };
}

describe("EnrolmentUssdHandler", () => {
  it("TC-02 path: category → course → enrol → END success", async () => {
    const enrol = vi.fn().mockResolvedValue(undefined);
    const enrolmentPort: UssdEnrolmentServicePort = { enrol };
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createInitialEnrolmentSession("user-1"),
      },
      handlers: [new EnrolmentUssdHandler(createCatalog(), enrolmentPort)],
    });

    const cat = await engine.handle(inbound({ text: "" }));
    expect(cat.message).toContain("Horticulture");
    expect(cat.continueSession).toBe(true);

    const courses = await engine.handle(inbound({ text: "1" }));
    expect(courses.message).toContain("Avocado");
    expect(courses.continueSession).toBe(true);

    const detail = await engine.handle(inbound({ text: "1*1" }));
    expect(detail.message).toContain("Enrol Now");

    const done = await engine.handle(inbound({ text: "1*1*1" }));
    expect(enrol).toHaveBeenCalledWith("user-1", "course-1");
    expect(done.continueSession).toBe(false);
    expect(done.message).toContain("Enrolled");
    expect(await sessions.get("sess-enrol")).toBeNull();
  });

  it("returns already enrolled END when enrol conflicts", async () => {
    const enrolmentPort: UssdEnrolmentServicePort = {
      enrol: vi
        .fn()
        .mockRejectedValue(new UssdEnrolmentError("already_enrolled", "already enrolled")),
    };
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createInitialEnrolmentSession("user-1"),
      },
      handlers: [new EnrolmentUssdHandler(createCatalog(), enrolmentPort)],
    });

    await engine.handle(inbound({ text: "" }));
    await engine.handle(inbound({ text: "1" }));
    await engine.handle(inbound({ text: "1*1" }));
    const done = await engine.handle(inbound({ text: "1*1*1" }));

    expect(done.continueSession).toBe(false);
    expect(done.message).toContain("already");
  });

  it("createInitialEnrolmentSession starts at screen 1", () => {
    const session = createInitialEnrolmentSession("user-1");
    expect(session.flow).toBe("enrolment");
    expect(session.screen).toBe(1);
    expect(session.userId).toBe("user-1");
    expect(session.menuVersion).toBe(USSD_MENU_VERSION);
  });
});
