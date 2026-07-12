import type { Certificate, PrismaClient } from "@prisma/client";

export type CertificateDto = {
  id: string;
  userId: string;
  courseId: string;
  pdfUrl: string;
  certificateCode: string;
  issuedAt: Date;
  createdAt: Date;
};

export type CreateCertificateInput = {
  userId: string;
  courseId: string;
  pdfUrl: string;
  certificateCode: string;
  issuedAt?: Date;
};

function toDto(row: Certificate): CertificateDto {
  return {
    id: row.id,
    userId: row.userId,
    courseId: row.courseId,
    pdfUrl: row.pdfUrl,
    certificateCode: row.certificateCode,
    issuedAt: row.issuedAt,
    createdAt: row.createdAt,
  };
}

export class CertificateRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByCode(certificateCode: string): Promise<CertificateDto | null> {
    const row = await this.prisma.certificate.findUnique({
      where: { certificateCode },
    });
    return row ? toDto(row) : null;
  }

  async findByUserCourse(userId: string, courseId: string): Promise<CertificateDto | null> {
    const row = await this.prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    return row ? toDto(row) : null;
  }

  async listByUser(userId: string): Promise<CertificateDto[]> {
    const rows = await this.prisma.certificate.findMany({
      where: { userId },
      orderBy: { issuedAt: "desc" },
    });
    return rows.map(toDto);
  }

  async create(input: CreateCertificateInput): Promise<CertificateDto> {
    try {
      const row = await this.prisma.certificate.create({
        data: {
          userId: input.userId,
          courseId: input.courseId,
          pdfUrl: input.pdfUrl,
          certificateCode: input.certificateCode,
          issuedAt: input.issuedAt ?? new Date(),
        },
      });
      return toDto(row);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const existing = await this.findByUserCourse(input.userId, input.courseId);
        if (existing) {
          return existing;
        }
        const byCode = await this.findByCode(input.certificateCode);
        if (byCode) {
          return byCode;
        }
      }
      throw error;
    }
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}
