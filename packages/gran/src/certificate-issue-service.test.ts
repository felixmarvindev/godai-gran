import { describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateCertificateCode } from "./certificate-code.js";
import { CERTIFICATE_DISCLAIMER, generateCertificatePdf } from "./certificate-pdf.js";
import {
  createCertificateStorage,
  LocalCertificateStorage,
  migrateLocalCertificatesToS3,
  S3CertificateStorage,
} from "./certificate-storage.js";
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
      const fetched = await storage.get({
        userId: "user-1",
        certificateCode: "GRAN-AVO-LOCAL01",
      });
      expect(fetched?.equals(body)).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("createCertificateStorage defaults to local", () => {
    const storage = createCertificateStorage({ CERT_STORAGE: "local" });
    expect(storage).toBeInstanceOf(LocalCertificateStorage);
  });
});

describe("S3CertificateStorage (S9-08)", () => {
  it("puts and gets via injected S3 client", async () => {
    const store = new Map<string, Buffer>();
    const client = {
      send: vi.fn(async (command: { input?: { Key?: string; Body?: Buffer } }) => {
        const name = command.constructor.name;
        const key = command.input?.Key ?? "";
        if (name === "PutObjectCommand") {
          store.set(key, Buffer.from(command.input?.Body ?? []));
          return {};
        }
        if (name === "GetObjectCommand") {
          const body = store.get(key);
          if (!body) {
            const err = new Error("NoSuchKey") as Error & { name: string };
            err.name = "NoSuchKey";
            throw err;
          }
          return {
            Body: {
              transformToByteArray: async () => new Uint8Array(body),
            },
          };
        }
        throw new Error(`unexpected command ${name}`);
      }),
    };

    const storage = new S3CertificateStorage({
      client: client as never,
      bucket: "gran-certs",
      publicBaseUrl: "https://cdn.example.com/certs",
      keyPrefix: "pilot",
    });

    const body = Buffer.from("%PDF-1.4 s3");
    const stored = await storage.put({
      userId: "user-1",
      courseId: "course-1",
      certificateCode: "GRAN-AVO-S3TEST1",
      body,
    });
    expect(stored.url).toBe("https://cdn.example.com/certs/pilot/user-1/GRAN-AVO-S3TEST1.pdf");
    expect(stored.objectKey).toBe("pilot/user-1/GRAN-AVO-S3TEST1.pdf");

    const fetched = await storage.get({
      userId: "user-1",
      certificateCode: "GRAN-AVO-S3TEST1",
    });
    expect(fetched?.equals(body)).toBe(true);
  });

  it("migrates local files into S3", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "gran-cert-mig-"));
    try {
      const local = new LocalCertificateStorage(dir);
      await local.put({
        userId: "user-9",
        courseId: "course-1",
        certificateCode: "GRAN-AVO-MIG0001",
        body: Buffer.from("%PDF-1.4 migrate"),
      });

      const uploaded: string[] = [];
      const client = {
        send: vi.fn(async (command: { input?: { Key?: string; Body?: Buffer } }) => {
          if (command.constructor.name === "PutObjectCommand") {
            uploaded.push(command.input?.Key ?? "");
            return {};
          }
          return {};
        }),
      };
      const s3 = new S3CertificateStorage({
        client: client as never,
        bucket: "gran-certs",
        publicBaseUrl: "http://localhost:9000/gran-certs",
      });
      const migrated = await migrateLocalCertificatesToS3(dir, s3);
      expect(migrated).toHaveLength(1);
      expect(migrated[0]?.certificateCode).toBe("GRAN-AVO-MIG0001");
      expect(uploaded).toContain("user-9/GRAN-AVO-MIG0001.pdf");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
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
      get: vi.fn().mockResolvedValue(null),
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
      get: vi.fn().mockResolvedValue(null),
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
    const storage = { put: vi.fn(), get: vi.fn() };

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
    const storage = { put: vi.fn(), get: vi.fn() };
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
