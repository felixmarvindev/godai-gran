import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { NotFoundError, UnauthorizedError, ValidationError } from "@godai/platform-kernel";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import {
  CertificateRepository,
  CERTIFICATE_DISCLAIMER,
  issuedDateFrom,
  verifyCertificateSignature,
} from "@godai/gran";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { issueCertificateAndNotify } from "../notifications/certificate-delivery.js";
import { createDomainEventPublisher } from "../events/domain-event-publisher.js";
import { resolveCertificateVerifySource } from "../admin/certificate-verify-analytics.js";

const generateSchema = z.object({
  courseId: z.string().uuid().optional(),
});

const verifyQuerySchema = z.object({
  sig: z.string().min(1).max(200).optional(),
  issued: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  source: z.enum(["api", "page", "qr"]).optional(),
});

/**
 * Certificates API (S6-06 / S6-07 / S9-07 / S9-09).
 * Public verify first; authenticated list + generate.
 */
export function createCertificatesRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  smsAdapter: SmsAdapter | null;
  allowlistPolicy: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
  /** HMAC secret for QR signature check (S9-07). */
  certVerifySecret?: string;
}): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const certificates = new CertificateRepository(deps.prisma);
  const verifySecret =
    deps.certVerifySecret?.trim() || process.env.CERT_VERIFY_SECRET?.trim() || "";
  const events = createDomainEventPublisher(deps.prisma);

  /** GET /v1/certificates/verify/:code — public (OQ-17 / OQ-23 / S9-09). */
  router.get("/verify/:code", async (req, res, next) => {
    try {
      const code = String(req.params.code ?? "").trim();
      if (!code) {
        throw new ValidationError("Certificate code required");
      }
      const query = verifyQuerySchema.parse(req.query);
      const source = resolveCertificateVerifySource({
        source: query.source,
        hasSignature: Boolean(query.sig),
      });

      const cert = await certificates.findByCode(code);
      if (!cert) {
        await recordVerifyHit(events, {
          certificateCode: code,
          source,
          found: false,
        });
        throw new NotFoundError("Certificate not found");
      }

      const [user, course] = await Promise.all([
        deps.prisma.user.findUnique({
          where: { id: cert.userId },
          select: { fullName: true },
        }),
        deps.prisma.course.findUnique({
          where: { id: cert.courseId },
          select: { title: true },
        }),
      ]);

      if (!user || !course) {
        await recordVerifyHit(events, {
          certificateCode: cert.certificateCode,
          source,
          found: false,
          certificateId: cert.id,
          userId: cert.userId,
          courseId: cert.courseId,
        });
        throw new NotFoundError("Certificate not found");
      }

      const recordIssuedDate = issuedDateFrom(cert.issuedAt);
      let signatureValid: boolean | null = null;
      if (query.sig) {
        if (!verifySecret) {
          signatureValid = null;
        } else {
          const claimedIssued = query.issued ?? recordIssuedDate;
          signatureValid = verifyCertificateSignature(
            { certificateCode: cert.certificateCode, issuedDate: claimedIssued },
            query.sig,
            verifySecret
          );
          if (query.issued && query.issued !== recordIssuedDate) {
            signatureValid = false;
          }
        }
      }

      await recordVerifyHit(events, {
        certificateCode: cert.certificateCode,
        source,
        found: true,
        certificateId: cert.id,
        userId: cert.userId,
        courseId: cert.courseId,
        signatureValid,
      });

      res.json({
        valid: true,
        holderName: user.fullName,
        courseTitle: course.title,
        issuedAt: cert.issuedAt.toISOString(),
        certificateCode: cert.certificateCode,
        disclaimer: CERTIFICATE_DISCLAIMER,
        signatureValid,
      });
    } catch (error) {
      next(error);
    }
  });

  /** GET /v1/certificates — list for authenticated user. */
  router.get("/", auth, requireAccessToken, async (req, res, next) => {
    try {
      const userId = req.auth!.sub;
      const rows = await certificates.listByUser(userId);
      res.json({
        certificates: rows.map((c) => ({
          id: c.id,
          courseId: c.courseId,
          certificateCode: c.certificateCode,
          pdfUrl: c.pdfUrl,
          issuedAt: c.issuedAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  /** GET /v1/certificates/:userId — same as list when userId matches JWT sub. */
  router.get("/:userId", auth, requireAccessToken, async (req, res, next) => {
    try {
      const userId = req.params.userId;
      if (userId !== req.auth!.sub) {
        throw new UnauthorizedError("Cannot view another user's certificates");
      }
      const rows = await certificates.listByUser(userId);
      res.json({
        certificates: rows.map((c) => ({
          id: c.id,
          courseId: c.courseId,
          certificateCode: c.certificateCode,
          pdfUrl: c.pdfUrl,
          issuedAt: c.issuedAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  /** POST /v1/certificates/generate — eligibility + issue + notify. */
  router.post("/generate", auth, requireAccessToken, async (req, res, next) => {
    try {
      const userId = req.auth!.sub;
      const body = generateSchema.parse(req.body ?? {});

      let courseId = body.courseId;
      if (!courseId) {
        const enrolment = await deps.prisma.enrolment.findFirst({
          where: { userId, status: { in: ["active", "completed"] } },
          orderBy: { updatedAt: "desc" },
          select: { courseId: true },
        });
        if (!enrolment) {
          throw new NotFoundError("No enrolment found for certificate generation");
        }
        courseId = enrolment.courseId;
      }

      const result = await issueCertificateAndNotify(
        deps.prisma,
        deps.smsAdapter,
        deps.allowlistPolicy,
        { userId, courseId },
        { whatsappSender: deps.whatsappSender ?? null }
      );

      if (result.issue.status === "not_eligible") {
        res.status(422).json({
          status: "not_eligible",
          eligibility: result.issue.eligibility,
          notify: result.notify ?? null,
        });
        return;
      }

      const statusCode = result.issue.status === "issued" ? 201 : 200;
      res.status(statusCode).json({
        status: result.issue.status,
        certificate: {
          id: result.issue.certificate.id,
          courseId: result.issue.certificate.courseId,
          certificateCode: result.issue.certificate.certificateCode,
          pdfUrl: result.issue.certificate.pdfUrl,
          issuedAt: result.issue.certificate.issuedAt.toISOString(),
        },
        eligibility: result.issue.eligibility,
        notify: result.notify ?? null,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

async function recordVerifyHit(
  events: ReturnType<typeof createDomainEventPublisher>,
  input: {
    certificateCode: string;
    source: "api" | "page" | "qr";
    found: boolean;
    certificateId?: string;
    userId?: string;
    courseId?: string;
    signatureValid?: boolean | null;
  }
): Promise<void> {
  try {
    await events.certificateVerified(input);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "Failed to persist certificate verify event",
        certificateCode: input.certificateCode,
        source: input.source,
        error: error instanceof Error ? error.message : "unknown",
      })
    );
  }
}
