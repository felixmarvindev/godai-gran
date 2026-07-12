import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import { createMainMenuSession, MainMenuUssdHandler } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdLessonPort } from "../lesson/lesson-ports.js";
import type { UssdCertificatePort, UssdCertificateSummary } from "./certificate-ports.js";
import { CertificatesUssdHandler } from "./certificate-handler.js";
import {
  formatCertificateEmptyScreen,
  formatCertificateScreen,
  USSD_CERTIFICATE_DISCLAIMER,
} from "./certificate-session.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-cert",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

const summary: UssdActiveEnrolmentSummary = {
  courseTitle: "Commercial Avocado Farming",
  currentWeek: 10,
  currentLesson: 50,
  totalLessons: 50,
};

const cert: UssdCertificateSummary = {
  courseTitle: "Commercial Avocado Farming",
  certificateCode: "GRAN-AVO-ABC12345",
  issuedAt: "2026-07-12T18:00:00.000Z",
};

const lessons: UssdLessonPort = {
  getTodaysLesson: vi.fn().mockResolvedValue(null),
  confirmRead: vi.fn().mockResolvedValue(false),
};

describe("formatCertificateScreen (S6-08)", () => {
  it("stays within 182 chars and includes code + disclaimer", () => {
    const screen = formatCertificateScreen(cert);
    expect(screen.length).toBeLessThanOrEqual(182);
    expect(screen).toContain("GRAN-AVO-ABC12345");
    expect(screen).toContain(USSD_CERTIFICATE_DISCLAIMER);
    expect(screen).toContain("12 Jul 2026");
  });

  it("formats empty state within 182 chars", () => {
    const screen = formatCertificateEmptyScreen();
    expect(screen.length).toBeLessThanOrEqual(182);
    expect(screen).toContain("No certificate yet");
  });
});

describe("CertificatesUssdHandler + MainMenu option 5 (S6-08)", () => {
  it("opens issued cert from menu and returns on 0", async () => {
    const certPort: UssdCertificatePort = {
      listCertificates: vi.fn().mockResolvedValue({ status: "issued", certificates: [cert] }),
    };
    const engine = new UssdEngine({
      sessions: new MemoryUssdSessionStore(),
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary, "Jane"),
      },
      handlers: [
        new MainMenuUssdHandler(lessons, undefined, undefined, certPort),
        new CertificatesUssdHandler(),
      ],
    });

    await engine.handle(inbound());
    const screen = await engine.handle(inbound({ text: "5" }));
    expect(screen.message).toContain("GRAN Cert");
    expect(screen.message).toContain("GRAN-AVO-ABC12345");
    expect(certPort.listCertificates).toHaveBeenCalledWith("user-1");

    const back = await engine.handle(inbound({ text: "5*0" }));
    expect(back.message).toContain("My Certificates");
  });

  it("shows empty state when none issued", async () => {
    const certPort: UssdCertificatePort = {
      listCertificates: vi.fn().mockResolvedValue({ status: "none" }),
    };
    const engine = new UssdEngine({
      sessions: new MemoryUssdSessionStore(),
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [
        new MainMenuUssdHandler(lessons, undefined, undefined, certPort),
        new CertificatesUssdHandler(),
      ],
    });

    await engine.handle(inbound());
    const screen = await engine.handle(inbound({ text: "5" }));
    expect(screen.message).toContain("No certificate yet");
  });
});
