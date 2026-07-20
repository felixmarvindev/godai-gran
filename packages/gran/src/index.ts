/** GRAN learning domain — courses, enrolments, quizzes, certificates */
export const GRAN_MODULE = "gran" as const;

/** Pilot course slug (seeded in prisma/seeds/course.ts) */
export const AVOCADO_COURSE_SLUG = "avocado-farming" as const;

export { CourseRepository } from "./course-repository.js";
export { EnrolmentRepository } from "./enrolment-repository.js";
export {
  EnrolmentService,
  type EnrolmentCreatedEvent,
  type EnrolmentCreatedHandler,
} from "./enrolment-service.js";
export {
  COURSE_FEE_LABEL,
  CourseCatalogService,
  MVP_CATEGORY_ORDER,
  USSD_MAX_PROMPT_CHARS,
  formatCourseListLabel,
  type CatalogCategory,
  type CourseListItem,
} from "./course-catalog-service.js";
export { LessonRepository } from "./lesson-repository.js";
export { LessonLogRepository } from "./lesson-log-repository.js";
export { QuizRepository } from "./quiz-repository.js";
export { QuizAttemptRepository } from "./quiz-attempt-repository.js";
export {
  QuizService,
  QUIZ_PASS_SCORE,
  QUIZ_MAX_ATTEMPTS,
  QUIZ_LESSONS_PER_WEEK,
  QUIZ_REMEDIATION_RETEST_ATTEMPT,
  scoreQuizAnswers,
  type OnWeekBlocked,
  type QuizRemediationPort,
  type QuizUnlockStatus,
  type SubmitQuizResult,
  type WeekBlockedEvent,
} from "./quiz-service.js";
export {
  missedQuestionPositions,
  allRecapLessonsConfirmed,
  parseStringIdArray,
} from "./remediation.js";
export {
  RemediationService,
  type RemediationPlanDto,
  type RecapLessonSummary,
} from "./remediation-service.js";
export {
  ProgressService,
  type LearnerProgressDto,
  type ProgressLookup,
} from "./progress-service.js";
export { AssignmentRepository, type AssignmentDto } from "./assignment-repository.js";
export {
  ASSIGNMENT_PROOF_STATUSES,
  isAssignmentProofStatus,
  type AssignmentProofStatus,
} from "./assignment-repository.js";
export {
  AssignmentService,
  formatAssignmentDoneReply,
  type MarkAssignmentDoneResult,
} from "./assignment-service.js";
export {
  AssignmentProofService,
  resolveOpenAssignmentWeek,
  type AttachProofResult,
  type ReviewProofResult,
} from "./assignment-proof-service.js";
export {
  CertificateRepository,
  type CertificateDto,
  type CreateCertificateInput,
} from "./certificate-repository.js";
export {
  CertificationEligibilityService,
  CERT_REQUIRED_LESSONS_DELIVERED,
  CERT_REQUIRED_QUIZ_WEEKS_ATTEMPTED,
  CERT_REQUIRED_WEEKS_PASSED,
  CERT_REQUIRED_ASSIGNMENTS,
  CERT_REQUIRED_CONFIRMATIONS,
  type EligibilityCounts,
  type EligibilityFailureReason,
  type EligibilityResult,
} from "./certification-eligibility-service.js";
export {
  LessonDeliveryService,
  computeNextProgress,
  type DeliverLessonOptions,
  type LessonDeliveryResult,
  type LessonDeliverySkipReason,
} from "./lesson-delivery-service.js";
export { isWeekdayInTimeZone, LESSON_SCHEDULE_TZ } from "./lesson-schedule.js";
export type {
  CourseDto,
  CreateDeliveryLogInput,
  CreateEnrolmentInput,
  CreateQuizAttemptInput,
  EnrolmentDto,
  LessonDto,
  LessonLogDto,
  QuizAttemptDto,
  QuizDto,
  QuizOption,
  QuizQuestionDto,
} from "./types.js";
export { chunkLessonForUssd, countWords } from "./lesson-chunk.js";
export {
  LESSON_WORD_COUNT_MAX,
  LESSON_WORD_COUNT_MIN,
  validateLessonForPublish,
  type PublishValidationResult,
} from "./lesson-publish-validation.js";
export {
  buildEnrolmentConfirmationSms,
  buildLessonDeliverySms,
  buildLessonDeliveryWhatsAppBody,
  buildLessonDeliveryTemplatePayload,
  buildLessonReminderSms,
  buildLessonReminderTemplatePayload,
  buildQuizUnlockSms,
  buildQuizUnlockTemplatePayload,
  buildQuizResultPassSms,
  buildQuizResultPassTemplatePayload,
  buildQuizResultFailSms,
  buildQuizResultFailTemplatePayload,
  buildQuizReminderSms,
  buildQuizReminderTemplatePayload,
  buildCertificateDeliverySms,
  buildCertificateDeliveryTemplatePayload,
  buildCertificateRemedialSms,
  buildReengagementTemplatePayload,
  serializeWhatsAppOutboxBody,
  parseWhatsAppOutboxBody,
  WHATSAPP_LESSON_BODY_MAX,
  buildLessonsPausedSms,
  buildLessonsResumedSms,
  buildOtpSms,
  buildRegistrationWelcomeSms,
  firstNameFromFullName,
  type LessonDeliveryTemplatePayload,
  type LessonReminderTemplatePayload,
  type QuizUnlockTemplatePayload,
  type QuizResultPassTemplatePayload,
  type QuizResultFailTemplatePayload,
  type QuizReminderTemplatePayload,
  type CertificateDeliveryTemplatePayload,
  type ReengagementTemplatePayload,
  type WhatsAppTemplatePayload,
} from "./sms-copy.js";
export {
  LESSON_DELIVERY_TEMPLATE_ID,
  LESSON_REMINDER_TEMPLATE_ID,
  QUIZ_UNLOCK_TEMPLATE_ID,
  QUIZ_RESULT_PASS_TEMPLATE_ID,
  QUIZ_RESULT_FAIL_TEMPLATE_ID,
  QUIZ_REMINDER_TEMPLATE_ID,
  CERTIFICATE_DELIVERY_TEMPLATE_ID,
  CERTIFICATE_REMEDIAL_TEMPLATE_ID,
  LESSON_REMINDER_DAYS,
  QUIZ_REMINDER_DAYS,
  lessonDeliveryIdempotencyKey,
  lessonReminderIdempotencyKey,
  quizUnlockIdempotencyKey,
  quizResultIdempotencyKey,
  quizReminderIdempotencyKey,
  certificateDeliveryIdempotencyKey,
  certificateRemedialIdempotencyKey,
  lessonReminderCutoff,
  quizReminderCutoff,
  resolveLessonPushChannel,
} from "./lesson-channel-router.js";
export { generateCertificateCode } from "./certificate-code.js";
export {
  CERTIFICATE_DISCLAIMER,
  generateCertificatePdf,
  type CertificatePdfInput,
} from "./certificate-pdf.js";
export {
  buildSignedVerifyUrl,
  canonicalCertificatePayload,
  issuedDateFrom,
  signCertificatePayload,
  verifyCertificateSignature,
  CERT_VERIFY_SIG_VERSION,
  type CertificateSignPayload,
} from "./certificate-verify-sign.js";
export {
  LocalCertificateStorage,
  S3CertificateStorage,
  createCertificateStorage,
  createS3ClientFromEnv,
  ensureCertificateBucket,
  listLocalCertificateFiles,
  migrateLocalCertificatesToS3,
  type CertificateStorage,
  type CertificateStorageEnv,
  type LocalCertFile,
  type S3CertificateStorageOptions,
  type StoredCertificate,
} from "./certificate-storage.js";
export {
  LocalObjectStorage,
  S3ObjectStorage,
  createMediaStorage,
  ensureMediaBucket,
  type MediaStorageEnv,
  type ObjectStorage,
  type S3ObjectStorageOptions,
  type StoredObject,
} from "./object-storage.js";
export {
  DEFAULT_ALLOWED_MEDIA_MIME_TYPES,
  DEFAULT_MEDIA_MAX_BYTES,
  NoopVirusScanner,
  validateMediaBytes,
  type MediaValidationInput,
  type MediaValidationResult,
  type VirusScanResult,
  type VirusScanner,
} from "./media-validation.js";
export {
  CertificateIssueService,
  type CertificateVerifyUrlOptions,
  type IssueCertificateInput,
  type IssueCertificateResult,
} from "./certificate-issue-service.js";
export {
  listEligibleQuizReminderTargets,
  resolveQuizUnlockedAt,
  type QuizReminderTarget,
} from "./quiz-reminder-eligibility.js";
export {
  normalizeKeywordText,
  parseKeyword,
  type KeywordAction,
  type KeywordActionType,
} from "./keyword-parser.js";
export {
  DEFERRED_REPLY,
  DONE_REPLY,
  DONE_STUB_REPLY,
  HELP_REPLY,
  InboundKeywordHandler,
  RESUME_REPLY,
  STOP_REPLY,
  formatQuizKeywordReply,
  formatAssignmentKeywordReply,
  formatCertKeywordReply,
  type AssignmentDonePort,
  type AssignmentDoneResult,
  type CertKeywordPort,
  type CertKeywordStatus,
  type EnrolmentPausePort,
  type KeywordHandleResult,
  type KeywordHandlerUserLookup,
  type LessonLogPort,
  type OnReadConfirmed,
  type QuizKeywordPort,
  type QuizKeywordStatus,
  type ProgressKeywordPort,
  type ProgressKeywordStatus,
  type TutorKeywordPort,
} from "./inbound-keyword-handler.js";
export { cancelPendingLessonReminder, type ReadConfirmedEvent } from "./lesson-reminder-hooks.js";
export {
  DEFAULT_ENGAGEMENT_RISK_THRESHOLDS,
  computeConfirmationLagDays,
  computeInactiveDays,
  parseEngagementRiskThresholds,
  scoreEngagementRisk,
  type EngagementRiskFactor,
  type EngagementRiskLevel,
  type EngagementRiskResult,
  type EngagementRiskSignals,
  type EngagementRiskThresholds,
} from "./engagement-risk.js";
export {
  EngagementRiskRepository,
  type EngagementRiskScoreDto,
} from "./engagement-risk-repository.js";
export { EngagementRiskService, type ScoreEnrolmentResult } from "./engagement-risk-service.js";
export {
  REENGAGEMENT_INACTIVE_DAYS,
  REENGAGEMENT_TEMPLATE_ID,
  buildReengagementMessage,
  reengagementCutoff,
  reengagementEpisodeKey,
  reengagementIdempotencyKey,
} from "./reengagement.js";
export { listReengagementTargets, type ReengagementTarget } from "./reengagement-eligibility.js";
