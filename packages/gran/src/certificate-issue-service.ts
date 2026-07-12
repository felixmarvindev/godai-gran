import type { CertificateRepository, CertificateDto } from "./certificate-repository.js";
import type {
  CertificationEligibilityService,
  EligibilityResult,
} from "./certification-eligibility-service.js";
import { generateCertificateCode } from "./certificate-code.js";
import { generateCertificatePdf } from "./certificate-pdf.js";
import type { CertificateStorage } from "./certificate-storage.js";

export type IssueCertificateInput = {
  userId: string;
  courseId: string;
  fullName: string;
  courseTitle: string;
  issuedAt?: Date;
};

export type IssueCertificateResult =
  | {
      status: "issued";
      certificate: CertificateDto;
      eligibility: EligibilityResult;
      created: boolean;
    }
  | {
      status: "already_issued";
      certificate: CertificateDto;
      eligibility: EligibilityResult;
    }
  | {
      status: "not_eligible";
      eligibility: EligibilityResult;
    };

/**
 * Issue PDF certificate when ADR-001 eligible (S6-04 / S6-05).
 * Idempotent per user+course.
 */
export class CertificateIssueService {
  constructor(
    private readonly eligibility: CertificationEligibilityService,
    private readonly certificates: CertificateRepository,
    private readonly storage: CertificateStorage
  ) {}

  async issue(input: IssueCertificateInput): Promise<IssueCertificateResult> {
    const eligibility = await this.eligibility.evaluate(input.userId, input.courseId);
    const existing = await this.certificates.findByUserCourse(input.userId, input.courseId);
    if (existing) {
      return { status: "already_issued", certificate: existing, eligibility };
    }

    if (!eligibility.eligible) {
      return { status: "not_eligible", eligibility };
    }

    const issuedAt = input.issuedAt ?? new Date();
    const certificateCode = generateCertificateCode();
    const pdf = generateCertificatePdf({
      fullName: input.fullName,
      courseTitle: input.courseTitle,
      certificateCode,
      issuedAt,
    });

    const stored = await this.storage.put({
      certificateCode,
      userId: input.userId,
      courseId: input.courseId,
      body: pdf,
    });

    const certificate = await this.certificates.create({
      userId: input.userId,
      courseId: input.courseId,
      pdfUrl: stored.url,
      certificateCode,
      issuedAt,
    });

    return {
      status: "issued",
      certificate,
      eligibility,
      created: true,
    };
  }
}
