import { describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateCertificateCode } from "./certificate-code.js";
import { CERTIFICATE_DISCLAIMER, generateCertificatePdf } from "./certificate-pdf.js";
import { createCertificateStorage, LocalCertificateStorage } from "./certificate-storage.js";
import { CertificateIssueService } from "./certificate-issue-service.js";
import type { CertificateRepository } from "./certificate-repository.js";
import type { CertificationEligibilityService } from "./certification-eligibility-service.js";

describe("generateCertificateCode", () => {
  it("uses GRAN-AVO prefix and hex suffix", () => {
    const code = generateCertificateCode();
    expect(code).toMatch(/^GRAN-AVO-[0-9A-F]{8}$/);
  });
});

describe("generateCertificatePdf (S6-04)", () => {
  it("produces a PDF buffer with name, code, and disclaimer", () => {
    const pdf = generateCertificatePdf({
      fullName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
      certificateCode: "GRAN-AVO-TESTCODE",
      issuedAt: new Date("2026-07-12T12:00:00.000Z"),
    });
    const text = pdf.toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("Jane Farmer");
    expect(text).toContain("GRAN-AVO-TESTCODE");
    expect(text).toContain("Commercial Avocado Farming");
    expect(CERTIFICATE_DISCLAIMER.length).toBeGreaterThan(20);
    expect(text).toContain("platform-issued");
  });

  it("embeds QR drawing ops when verifyUrl set (S9-07)", () => {
    const pdf = generateCertificatePdf({
      fullName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
      certificateCode: "GRAN-AVO-TESTCODE",
      issuedAt: new Date("2026-07-12T12:00:00.000Z"),
      verifyUrl: "http://localhost:3001/verify/GRAN-AVO-TESTCODE?issued=2026-07-12&sig=abc",
    });
    const text = pdf.toString("latin1");
    expect(text).toContain("Scan to verify");
    expect(text).toMatch(/\bre f\b/);
  });
});

describe("LocalCertificateStorage", () => {
  it("writes PDF and returns file URL", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "gran-cert-"));
    try {
      const storage = new LocalCertificateStorage(dir);
      const body = Buffer.from("%PDF-1.4 test");
      const stored = await storage.put({
        certificateCode: "GRAN-AVO-LOCAL01",
        userId: "user-1",
        courseId: "course-1",
        body,
      });
      expect(stored.url).toContain("GRAN-AVO-LOCAL01.pdf");
      expect(stored.absolutePath).toBeTruthy();
      const written = await readFile(stored.absolutePath!);
      expect(written.equals(body)).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("createCertificateStorage defaults to local", () => {
    const storage = createCertificateStorage({ CERT_STORAGE: "local" });
    expect(storage).toBeInstanceOf(LocalCertificateStorage);
  });
});

describe("CertificateIssueService (S6-05)", () => {
  const eligibilityOk = {
    evaluate: vi.fn().mockResolvedValue({
      eligible: true,
      counts: {
        lessonsDelivered: 50,
        quizWeeksAttempted: 10,
        weeksPassed: 7,
        assignmentsSubmitted: 7,
        lessonsConfirmed: 40,
      },
      failures: [],
    }),
  } as unknown as CertificationEligibilityService;

  it("issues PDF when eligible", async () => {
    const certificates = {
      findByUserCourse: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async (input) => ({
        id: "cert-1",
        ...input,
        createdAt: new Date(),
      })),
    } as unknown as CertificateRepository;
    const storage = {
      put: vi.fn().mockResolvedValue({ url: "file:///tmp/cert.pdf" }),
    };

    const service = new CertificateIssueService(eligibilityOk, certificates, storage);
    const result = await service.issue({
      userId: "user-1",
      courseId: "course-1",
      fullName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
      issuedAt: new Date("2026-07-12T12:00:00.000Z"),
    });

    expect(result.status).toBe("issued");
    if (result.status !== "issued") return;
    expect(result.certificate.pdfUrl).toBe("file:///tmp/cert.pdf");
    expect(storage.put).toHaveBeenCalled();
    expect(certificates.create).toHaveBeenCalled();
  });

  it("embeds signed verify QR when options provided (S9-07)", async () => {
    const certificates = {
      findByUserCourse: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async (input) => ({
        id: "cert-1",
        ...input,
        createdAt: new Date(),
      })),
    } as unknown as CertificateRepository;
    const storage = {
      put: vi.fn().mockResolvedValue({ url: "file:///tmp/cert.pdf" }),
    };

    const service = new CertificateIssueService(eligibilityOk, certificates, storage, {
      secret: "test-cert-verify-secret-32chars!!",
      publicBaseUrl: "http://localhost:3001",
    });
    await service.issue({
      userId: "user-1",
      courseId: "course-1",
      fullName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
      issuedAt: new Date("2026-07-12T12:00:00.000Z"),
    });

    expect(storage.put).toHaveBeenCalled();
    const body = (storage.put as ReturnType<typeof vi.fn>).mock.calls[0][0].body as Buffer;
    expect(body.toString("latin1")).toContain("Scan to verify");
  });

  it("returns not_eligible without creating (AS-09b)", async () => {
    const eligibility = {
      evaluate: vi.fn().mockResolvedValue({
        eligible: false,
        counts: {
          lessonsDelivered: 10,
          quizWeeksAttempted: 2,
          weeksPassed: 1,
          assignmentsSubmitted: 0,
          lessonsConfirmed: 5,
        },
        failures: ["lessons_delivered", "weeks_passed"],
      }),
    } as unknown as CertificationEligibilityService;
    const certificates = {
      findByUserCourse: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
    } as unknown as CertificateRepository;
    const storage = { put: vi.fn() };

    const service = new CertificateIssueService(eligibility, certificates, storage);
    const result = await service.issue({
      userId: "user-1",
      courseId: "course-1",
      fullName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
    });

    expect(result.status).toBe("not_eligible");
    expect(storage.put).not.toHaveBeenCalled();
    expect(certificates.create).not.toHaveBeenCalled();
  });

  it("returns already_issued when row exists", async () => {
    const certificates = {
      findByUserCourse: vi.fn().mockResolvedValue({
        id: "cert-1",
        userId: "user-1",
        courseId: "course-1",
        pdfUrl: "file:///tmp/old.pdf",
        certificateCode: "GRAN-AVO-OLD",
        issuedAt: new Date(),
        createdAt: new Date(),
      }),
      create: vi.fn(),
    } as unknown as CertificateRepository;
    const storage = { put: vi.fn() };
    const service = new CertificateIssueService(eligibilityOk, certificates, storage);
    const result = await service.issue({
      userId: "user-1",
      courseId: "course-1",
      fullName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
    });
    expect(result.status).toBe("already_issued");
    expect(storage.put).not.toHaveBeenCalled();
  });
});
