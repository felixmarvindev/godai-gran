import type { LlmClient } from "@godai/platform-kernel";
import type { PrismaClient } from "@prisma/client";
import { HELP_REPLY } from "@godai/gran";

export const TUTOR_QA_AUDIT_ACTION = "gran.tutor.qa" as const;
export const TUTOR_OUT_OF_SCOPE_SENTINEL = "OUT_OF_SCOPE";

const DEFAULT_MAX_BETA_USERS = 10;
const MAX_CORPUS_CHARS = 12_000;
const MAX_ANSWER_CHARS = 500;

export type TutorBetaConfig = {
  enabled: boolean;
  /** Normalized allowlist; empty = any consented user (still capped by maxUsers on opt-in). */
  allowlistMsisdns: string[];
  maxUsers: number;
};

export function parseTutorBetaEnabled(raw: string | undefined): boolean {
  return raw === "1" || raw?.toLowerCase() === "true";
}

export function parseTutorBetaAllowlist(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  return [
    ...new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  ].slice(0, DEFAULT_MAX_BETA_USERS);
}

export function parseTutorBetaMaxUsers(raw: string | undefined): number {
  const n = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_MAX_BETA_USERS;
  return Math.min(n, DEFAULT_MAX_BETA_USERS);
}

export function createTutorBetaConfigFromEnv(env: {
  TUTOR_BETA_ENABLED?: string;
  TUTOR_BETA_MSISDNS?: string;
  TUTOR_BETA_MAX_USERS?: string;
}): TutorBetaConfig {
  return {
    enabled: parseTutorBetaEnabled(env.TUTOR_BETA_ENABLED),
    allowlistMsisdns: parseTutorBetaAllowlist(env.TUTOR_BETA_MSISDNS),
    maxUsers: parseTutorBetaMaxUsers(env.TUTOR_BETA_MAX_USERS),
  };
}

type LessonChunk = {
  id: string;
  lessonNumber: number;
  weekNumber: number;
  title: string;
  bodyText: string;
};

function buildProgressScopedCorpus(lessons: LessonChunk[]): {
  text: string;
  lessonIds: string[];
} {
  const included: LessonChunk[] = [];
  let used = 0;
  for (const lesson of lessons) {
    const chunk = formatLessonChunk(lesson);
    if (used + chunk.length + 2 > MAX_CORPUS_CHARS) {
      break;
    }
    included.push(lesson);
    used += chunk.length + 2;
  }
  return {
    text: included.map(formatLessonChunk).join("\n\n"),
    lessonIds: included.map((l) => l.id),
  };
}

function formatLessonChunk(lesson: LessonChunk): string {
  return `Lesson ${lesson.lessonNumber} (Week ${lesson.weekNumber}) — ${lesson.title}\n${lesson.bodyText.trim()}`;
}

/**
 * Closed-beta GRAN Tutor: answers free-form WA questions grounded in published
 * course corpus up to the learner's progress cursor (S10-06).
 */
export class GranTutorService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly llm: LlmClient | null,
    private readonly config: TutorBetaConfig
  ) {}

  async tryAnswer(msisdn: string, question: string): Promise<{ reply: string } | null> {
    if (!this.config.enabled || !this.llm) {
      return null;
    }

    const normalizedQuestion = question.trim();
    if (!normalizedQuestion || normalizedQuestion.length > 800) {
      return null;
    }

    if (
      this.config.allowlistMsisdns.length > 0 &&
      !this.config.allowlistMsisdns.includes(msisdn.trim())
    ) {
      return null;
    }

    const user = await this.prisma.user.findUnique({
      where: { msisdn: msisdn.trim() },
      select: { id: true, msisdn: true, whatsappOptedIn: true },
    });
    if (!user?.whatsappOptedIn) {
      return null;
    }

    const consent = await this.prisma.consentLog.findFirst({
      where: { userId: user.id, consentType: "tutor_beta" },
      select: { id: true },
    });
    if (!consent) {
      return null;
    }

    const enrolment = await this.prisma.enrolment.findFirst({
      where: { userId: user.id, status: "active" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        courseId: true,
        currentWeek: true,
        currentLesson: true,
        course: { select: { title: true } },
      },
    });
    if (!enrolment) {
      return { reply: HELP_REPLY };
    }

    const lessons = await this.prisma.lesson.findMany({
      where: {
        courseId: enrolment.courseId,
        status: "published",
        lessonNumber: { lte: enrolment.currentLesson },
      },
      orderBy: { lessonNumber: "asc" },
      select: {
        id: true,
        lessonNumber: true,
        weekNumber: true,
        title: true,
        bodyText: true,
      },
    });

    if (lessons.length === 0) {
      await this.logQa({
        userId: user.id,
        question: normalizedQuestion,
        answer: HELP_REPLY,
        grounded: false,
        lessonIds: [],
        model: null,
        provider: null,
        reason: "empty_corpus",
      });
      return { reply: HELP_REPLY };
    }

    const corpus = buildProgressScopedCorpus(lessons);

    const system = [
      "You are GRAN Tutor for Kenyan avocado farmers on the Godai GRAN course.",
      "Answer ONLY using the published lesson corpus and learner progress below.",
      "Do not invent advice, chemicals, dosages, or regulations not present in the corpus.",
      "Keep the reply under 400 characters, plain WhatsApp text, practical and safety-first.",
      `If the question cannot be answered from the corpus, reply with exactly: ${TUTOR_OUT_OF_SCOPE_SENTINEL}`,
    ].join(" ");

    const userPrompt = [
      `Course: ${enrolment.course.title}`,
      `Learner progress: week ${enrolment.currentWeek}, lesson cursor ${enrolment.currentLesson}`,
      "",
      "Published lesson corpus (progress-scoped):",
      corpus.text,
      "",
      `Farmer question: ${normalizedQuestion}`,
    ].join("\n");

    let completion: { text: string; model: string; provider: string };
    try {
      const result = await this.llm.complete({
        system,
        user: userPrompt,
        temperature: 0.2,
        maxTokens: 220,
      });
      completion = {
        text: result.text.trim(),
        model: result.model,
        provider: result.provider,
      };
    } catch (error) {
      console.error("GRAN Tutor LLM failed", error);
      await this.logQa({
        userId: user.id,
        question: normalizedQuestion,
        answer: HELP_REPLY,
        grounded: false,
        lessonIds: corpus.lessonIds,
        model: null,
        provider: null,
        reason: "llm_error",
      });
      return { reply: HELP_REPLY };
    }

    const outOfScope =
      completion.text.toUpperCase().includes(TUTOR_OUT_OF_SCOPE_SENTINEL) ||
      completion.text.length === 0;

    if (outOfScope) {
      await this.logQa({
        userId: user.id,
        question: normalizedQuestion,
        answer: HELP_REPLY,
        grounded: false,
        lessonIds: corpus.lessonIds,
        model: completion.model,
        provider: completion.provider,
        reason: "out_of_scope",
      });
      return { reply: HELP_REPLY };
    }

    const reply =
      completion.text.length > MAX_ANSWER_CHARS
        ? `${completion.text.slice(0, MAX_ANSWER_CHARS - 1)}…`
        : completion.text;

    await this.logQa({
      userId: user.id,
      question: normalizedQuestion,
      answer: reply,
      grounded: true,
      lessonIds: corpus.lessonIds,
      model: completion.model,
      provider: completion.provider,
      reason: "grounded",
    });

    return { reply };
  }

  private async logQa(input: {
    userId: string;
    question: string;
    answer: string;
    grounded: boolean;
    lessonIds: string[];
    model: string | null;
    provider: string | null;
    reason: string;
  }): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        actorId: input.userId,
        actorType: "user",
        action: TUTOR_QA_AUDIT_ACTION,
        resourceType: "tutor_qa",
        resourceId: input.userId,
        payloadJson: {
          question: input.question,
          answer: input.answer,
          grounded: input.grounded,
          lessonIds: input.lessonIds,
          model: input.model,
          provider: input.provider,
          reason: input.reason,
        },
      },
    });
  }
}
