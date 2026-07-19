import type { WhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import {
  AssignmentRepository,
  buildCertificateDeliverySms,
  buildCertificateDeliveryTemplatePayload,
  buildCertificateRemedialSms,
  CertificateIssueService,
  CertificateRepository,
  CertificationEligibilityService,
  CERTIFICATE_DELIVERY_TEMPLATE_ID,
  CERTIFICATE_REMEDIAL_TEMPLATE_ID,
  certificateDeliveryIdempotencyKey,
  certificateRemedialIdempotencyKey,
  createCertificateStorage,
  QuizAttemptRepository,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
  type CertificateStorage,
  type IssueCertificateResult,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";
import { createDomainEventPublisher } from "../events/domain-event-publisher.js";

export type CertificateNotifyOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: WhatsAppSender | null;
  storage?: CertificateStorage;
};

export type IssueAndNotifyResult = {
  issue: IssueCertificateResult;
  notify?:
    | { status: "skipped"; reason: string }
    | {
        status: "sent";
        channel: "whatsapp" | "sms";
        outboxId: string;
        templateId: string;
        smsFallbackOutboxId?: string;
      };
};

/**
 * Evaluate eligibility, issue PDF if eligible, notify delivery or remedial (S6-05 / AS-09).
 */
export async function issueCertificateAndNotify(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  input: { userId: string; courseId: string },
  options?: CertificateNotifyOptions
): Promise<IssueAndNotifyResult> {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  const course = await prisma.course.findUnique({ where: { id: input.courseId } });
  if (!user || !course) {
    return {
      issue: {
        status: "not_eligible",
        eligibility: {
          eligible: false,
          counts: {
            lessonsDelivered: 0,
            quizWeeksAttempted: 0,
            weeksPassed: 0,
            assignmentsSubmitted: 0,
            lessonsConfirmed: 0,
          },
          failures: [
            "lessons_delivered",
            "quiz_weeks_attempted",
            "weeks_passed",
            "assignments_submitted",
            "lessons_confirmed",
          ],
        },
      },
      notify: { status: "skipped", reason: "not_found" },
    };
  }

  const attempts = new QuizAttemptRepository(prisma);
  const assignments = new AssignmentRepository(prisma);
  const eligibility = new CertificationEligibilityService(prisma, attempts, assignments);
  const certificates = new CertificateRepository(prisma);
  const storage =
    options?.storage ??
    createCertificateStorage({
      CERT_STORAGE: process.env.CERT_STORAGE,
      CERT_STORAGE_DIR: process.env.CERT_STORAGE_DIR,
      CERT_PUBLIC_BASE_URL: process.env.CERT_PUBLIC_BASE_URL,
      CERT_S3_BUCKET: process.env.CERT_S3_BUCKET,
      CERT_S3_ENDPOINT: process.env.CERT_S3_ENDPOINT,
      CERT_S3_PREFIX: process.env.CERT_S3_PREFIX,
      CERT_S3_FORCE_PATH_STYLE: process.env.CERT_S3_FORCE_PATH_STYLE,
      AWS_REGION: process.env.AWS_REGION,
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    });

  const verifySecret = process.env.CERT_VERIFY_SECRET?.trim();
  const verifyPublicBase =
    process.env.CERT_VERIFY_PUBLIC_BASE?.trim() ||
    process.env.CERT_PUBLIC_BASE_URL?.trim() ||
    "http://localhost:3001";
  const verifyUrlOptions =
    verifySecret && verifyPublicBase
      ? { secret: verifySecret, publicBaseUrl: verifyPublicBase }
      : undefined;

  const issueService = new CertificateIssueService(
    eligibility,
    certificates,
    storage,
    verifyUrlOptions
  );
  const issue = await issueService.issue({
    userId: input.userId,
    courseId: input.courseId,
    fullName: user.fullName,
    courseTitle: course.title,
  });

  if (issue.status === "issued" && issue.created) {
    await createDomainEventPublisher(prisma).certificateIssued(
      {
        certificateId: issue.certificate.id,
        userId: issue.certificate.userId,
        courseId: issue.certificate.courseId,
        certificateCode: issue.certificate.certificateCode,
        issuedAt: issue.certificate.issuedAt,
      },
      { correlationId: options?.correlationId }
    );
  }

  if (issue.status === "not_eligible") {
    const notify = await sendRemedial(
      prisma,
      smsAdapter,
      allowlistPolicy,
      user,
      input.courseId,
      options
    );
    return { issue, notify };
  }

  if (issue.status === "issued" || issue.status === "already_issued") {
    const notify = await sendDelivery(
      prisma,
      smsAdapter,
      allowlistPolicy,
      user,
      {
        courseId: input.courseId,
        courseTitle: course.title,
        certificateCode: issue.certificate.certificateCode,
        pdfUrl: issue.certificate.pdfUrl,
      },
      options
    );
    return { issue, notify };
  }

  return { issue };
}

async function sendDelivery(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  user: { id: string; msisdn: string; fullName: string; whatsappOptedIn: boolean },
  cert: {
    courseId: string;
    courseTitle: string;
    certificateCode: string;
    pdfUrl: string;
  },
  options?: CertificateNotifyOptions
) {
  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const templateId = CERTIFICATE_DELIVERY_TEMPLATE_ID;
  const copyInput = {
    fullName: user.fullName,
    courseTitle: cert.courseTitle,
    certificateCode: cert.certificateCode,
    pdfUrl: cert.pdfUrl,
  };

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body: buildCertificateDeliverySms(copyInput),
        templateId,
        idempotencyKey: certificateDeliveryIdempotencyKey(user.id, cert.courseId, "sms"),
        correlationId: options?.correlationId,
      },
      { allowlistPolicy }
    );
    return {
      status: "sent" as const,
      channel,
      outboxId: outbox.outboxId,
      templateId,
    };
  }

  const templatePayload = buildCertificateDeliveryTemplatePayload(copyInput);
  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: serializeWhatsAppOutboxBody(templatePayload),
    templateId,
    idempotencyKey: certificateDeliveryIdempotencyKey(user.id, cert.courseId, "whatsapp"),
    correlationId: options?.correlationId,
  });

  let smsFallbackOutboxId: string | undefined;
  if (waOutbox.isNew) {
    const waStatus = await sendPendingWhatsApp(prisma, waOutbox.outboxId, {
      forceFail: options?.forceWhatsAppFail,
      sender: options?.whatsappSender ?? null,
    });
    if (waStatus === "failed") {
      const smsOutbox = await enqueueAndSendSms(
        prisma,
        smsAdapter,
        {
          msisdn: user.msisdn,
          body: buildCertificateDeliverySms(copyInput),
          templateId,
          idempotencyKey: certificateDeliveryIdempotencyKey(user.id, cert.courseId, "sms-fallback"),
          correlationId: options?.correlationId,
        },
        { allowlistPolicy }
      );
      smsFallbackOutboxId = smsOutbox.outboxId;
    }
  }

  return {
    status: "sent" as const,
    channel,
    outboxId: waOutbox.outboxId,
    templateId,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}

async function sendRemedial(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  user: { id: string; msisdn: string; fullName: string; whatsappOptedIn: boolean },
  courseId: string,
  options?: CertificateNotifyOptions
) {
  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const templateId = CERTIFICATE_REMEDIAL_TEMPLATE_ID;
  const body = buildCertificateRemedialSms({ fullName: user.fullName });

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body,
        templateId,
        idempotencyKey: certificateRemedialIdempotencyKey(user.id, courseId, "sms"),
        correlationId: options?.correlationId,
      },
      { allowlistPolicy }
    );
    return {
      status: "sent" as const,
      channel,
      outboxId: outbox.outboxId,
      templateId,
    };
  }

  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body,
    templateId,
    idempotencyKey: certificateRemedialIdempotencyKey(user.id, courseId, "whatsapp"),
    correlationId: options?.correlationId,
  });

  return {
    status: "sent" as const,
    channel,
    outboxId: waOutbox.outboxId,
    templateId,
  };
}
