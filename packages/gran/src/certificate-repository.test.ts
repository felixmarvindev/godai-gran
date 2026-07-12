import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { CertificateRepository } from "./certificate-repository.js";

const now = new Date("2026-07-12T18:00:00.000Z");

const certRow = {
  id: "cert-1",
  userId: "user-1",
  courseId: "course-1",
  pdfUrl: "file:///tmp/cert-1.pdf",
  certificateCode: "GRAN-AVO-ABC123",
  issuedAt: now,
  createdAt: now,
};

describe("CertificateRepository", () => {
  it("findByCode returns dto", async () => {
    const prisma = {
      certificate: {
        findUnique: vi.fn().mockResolvedValue(certRow),
      },
    };
    const repo = new CertificateRepository(prisma as unknown as PrismaClient);
    const result = await repo.findByCode("GRAN-AVO-ABC123");
    expect(result?.certificateCode).toBe("GRAN-AVO-ABC123");
    expect(prisma.certificate.findUnique).toHaveBeenCalledWith({
      where: { certificateCode: "GRAN-AVO-ABC123" },
    });
  });

  it("findByUserCourse returns dto", async () => {
    const prisma = {
      certificate: {
        findUnique: vi.fn().mockResolvedValue(certRow),
      },
    };
    const repo = new CertificateRepository(prisma as unknown as PrismaClient);
    const result = await repo.findByUserCourse("user-1", "course-1");
    expect(result?.id).toBe("cert-1");
  });

  it("create inserts certificate", async () => {
    const prisma = {
      certificate: {
        create: vi.fn().mockResolvedValue(certRow),
      },
    };
    const repo = new CertificateRepository(prisma as unknown as PrismaClient);
    const result = await repo.create({
      userId: "user-1",
      courseId: "course-1",
      pdfUrl: "file:///tmp/cert-1.pdf",
      certificateCode: "GRAN-AVO-ABC123",
      issuedAt: now,
    });
    expect(result.certificateCode).toBe("GRAN-AVO-ABC123");
  });

  it("create is idempotent on unique conflict", async () => {
    const prisma = {
      certificate: {
        create: vi.fn().mockRejectedValue({ code: "P2002" }),
        findUnique: vi.fn().mockResolvedValue(certRow),
      },
    };
    const repo = new CertificateRepository(prisma as unknown as PrismaClient);
    const result = await repo.create({
      userId: "user-1",
      courseId: "course-1",
      pdfUrl: "file:///tmp/other.pdf",
      certificateCode: "GRAN-AVO-OTHER",
    });
    expect(result.id).toBe("cert-1");
  });
});
