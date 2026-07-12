import type { PrismaClient } from "@prisma/client";
import type { UssdCertificateLookup, UssdCertificatePort } from "@godai/channels";
import { CertificateRepository, CourseRepository } from "@godai/gran";

export function createUssdCertificatePort(prisma: PrismaClient): UssdCertificatePort {
  const certificates = new CertificateRepository(prisma);
  const courses = new CourseRepository(prisma);

  return {
    async listCertificates(userId: string): Promise<UssdCertificateLookup> {
      const rows = await certificates.listByUser(userId);
      if (rows.length === 0) {
        return { status: "none" };
      }

      const mapped = await Promise.all(
        rows.map(async (row) => {
          const course = await courses.findCourseById(row.courseId);
          return {
            courseTitle: course?.title ?? "Course",
            certificateCode: row.certificateCode,
            issuedAt: row.issuedAt.toISOString(),
          };
        })
      );

      return { status: "issued", certificates: mapped };
    },
  };
}
