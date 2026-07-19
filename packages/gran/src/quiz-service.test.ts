import { describe, expect, it, vi } from "vitest";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type { QuizAttemptRepository } from "./quiz-attempt-repository.js";
import type { QuizRepository } from "./quiz-repository.js";
import {
  QuizService,
  QUIZ_MAX_ATTEMPTS,
  QUIZ_PASS_SCORE,
  scoreQuizAnswers,
} from "./quiz-service.js";
import type { EnrolmentDto, QuizDto, QuizQuestionDto } from "./types.js";

const now = new Date("2026-07-12T12:00:00.000Z");

const enrolment: EnrolmentDto = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 6,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

const quiz: QuizDto = {
  id: "quiz-1",
  courseId: "course-1",
  weekNumber: 1,
  createdAt: now,
  updatedAt: now,
};

const questions: QuizQuestionDto[] = [1, 2, 3, 4, 5].map((position) => ({
  id: `q-${position}`,
  quizId: "quiz-1",
  position,
  prompt: `Q${position}`,
  options: [
    { label: "A", text: "Wrong", isCorrect: false },
    { label: "B", text: "Wrong", isCorrect: false },
    { label: "C", text: "Correct", isCorrect: true },
  ],
  createdAt: now,
  updatedAt: now,
}));

function buildService(overrides?: {
  deliveredCount?: number;
  attemptCount?: number;
  bestPassed?: boolean;
  enrolment?: EnrolmentDto | null;
  onWeekBlocked?: ReturnType<typeof vi.fn>;
}) {
  const quizzes = {
    findQuizByCourseWeek: vi.fn().mockResolvedValue(quiz),
    listQuestions: vi.fn().mockResolvedValue(questions),
  } as unknown as QuizRepository;

  const attempts = {
    countAttempts: vi.fn().mockResolvedValue(overrides?.attemptCount ?? 0),
    findBestAttempt: vi.fn().mockResolvedValue(
      overrides?.bestPassed
        ? {
            id: "a0",
            userId: "user-1",
            quizId: "quiz-1",
            score: 5,
            passed: true,
            attemptNumber: 1,
            channel: "ussd",
            attemptedAt: now,
          }
        : null
    ),
    createAttempt: vi.fn().mockImplementation(async (input) => ({
      id: "attempt-new",
      ...input,
      attemptedAt: now,
    })),
  } as unknown as QuizAttemptRepository;

  const enrolments = {
    getActiveEnrolment: vi
      .fn()
      .mockResolvedValue(overrides?.enrolment === undefined ? enrolment : overrides.enrolment),
    updateProgress: vi.fn().mockImplementation(async (_id, progress) => ({
      ...enrolment,
      ...progress,
    })),
  } as unknown as EnrolmentRepository;

  const lessonLogs = {
    countDeliveredForWeek: vi.fn().mockResolvedValue(overrides?.deliveredCount ?? 5),
  } as unknown as LessonLogRepository;

  const onWeekBlocked = overrides?.onWeekBlocked;
  const service = new QuizService(quizzes, attempts, enrolments, lessonLogs, onWeekBlocked);

  return { service, quizzes, attempts, enrolments, lessonLogs, onWeekBlocked };
}

describe("scoreQuizAnswers", () => {
  it("counts correct labels case-insensitively", () => {
    expect(scoreQuizAnswers(questions, ["C", "c", "C", "A", "C"])).toBe(4);
    expect(QUIZ_PASS_SCORE).toBe(4);
    expect(QUIZ_MAX_ATTEMPTS).toBe(2);
  });
});

describe("QuizService", () => {
  it("reports unlocked when 5 lessons delivered", async () => {
    const { service } = buildService({ deliveredCount: 5 });
    const status = await service.getUnlockStatus("user-1", "course-1", 1);
    expect(status.unlocked).toBe(true);
    expect(status.attemptsRemaining).toBe(2);
    expect(status.supervisedRetestAvailable).toBe(false);
  });

  it("reports not unlocked when fewer than 5 deliveries", async () => {
    const { service } = buildService({ deliveredCount: 4 });
    expect(await service.isUnlocked("user-1", "course-1", 1)).toBe(false);
  });

  it("pass 4/5 advances currentWeek (TC-07)", async () => {
    const { service, enrolments, attempts } = buildService();
    const result = await service.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "A"],
      channel: "ussd",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.passed).toBe(true);
    expect(result.score).toBe(4);
    expect(result.weekAdvanced).toBe(true);
    expect(enrolments.updateProgress).toHaveBeenCalledWith("enr-1", {
      currentWeek: 2,
      currentLesson: 6,
    });
    expect(attempts.createAttempt).toHaveBeenCalled();
  });

  it("fail then retake pass advances week (TC-08)", async () => {
    const { service: first, enrolments: enrolments1 } = buildService({ attemptCount: 0 });
    const fail = await first.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["A", "A", "A", "A", "A"],
      channel: "ussd",
    });
    expect(fail.ok && fail.passed === false).toBe(true);
    if (!fail.ok) return;
    expect(fail.attemptsRemaining).toBe(1);
    expect(enrolments1.updateProgress).not.toHaveBeenCalled();

    const { service: second, enrolments } = buildService({ attemptCount: 1 });
    const pass = await second.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "C"],
      channel: "ussd",
    });
    expect(pass.ok && pass.passed).toBe(true);
    if (!pass.ok) return;
    expect(pass.weekAdvanced).toBe(true);
    expect(pass.blocked).toBe(false);
    expect(enrolments.updateProgress).toHaveBeenCalledWith("enr-1", {
      currentWeek: 2,
      currentLesson: 6,
    });
  });

  it("fail then allows retake; second fail blocks week (TC-09 stub)", async () => {
    const onWeekBlocked = vi.fn();
    const { service: first } = buildService({ attemptCount: 0 });
    const fail1 = await first.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["A", "A", "A", "A", "A"],
      channel: "ussd",
    });
    expect(fail1.ok && fail1.passed === false).toBe(true);
    if (!fail1.ok) return;
    expect(fail1.attemptsRemaining).toBe(1);
    expect(fail1.blocked).toBe(false);

    const { service: second, enrolments } = buildService({
      attemptCount: 1,
      enrolment: { ...enrolment, currentWeek: 2 },
      onWeekBlocked,
    });
    const fail2 = await second.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["A", "A", "A", "A", "A"],
      channel: "ussd",
    });
    expect(fail2.ok && fail2.blocked).toBe(true);
    if (!fail2.ok) return;
    expect(fail2.attemptsRemaining).toBe(0);
    expect(enrolments.updateProgress).toHaveBeenCalledWith("enr-1", {
      currentWeek: 1,
      currentLesson: 6,
    });
    expect(onWeekBlocked).toHaveBeenCalledWith({
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
      quizId: "quiz-1",
    });
  });

  it("allows one supervised remediation retest after unlock (S9-05)", async () => {
    const remediation = {
      isSupervisedRetestAvailable: vi.fn().mockResolvedValue(true),
      markPassed: vi.fn(),
      markRetestFailed: vi.fn(),
    };
    const quizzes = {
      findQuizByCourseWeek: vi.fn().mockResolvedValue(quiz),
      listQuestions: vi.fn().mockResolvedValue(questions),
    } as unknown as QuizRepository;
    const attempts = {
      countAttempts: vi.fn().mockResolvedValue(2),
      findBestAttempt: vi.fn().mockResolvedValue(null),
      createAttempt: vi.fn().mockImplementation(async (input) => ({
        id: "attempt-3",
        ...input,
        attemptedAt: now,
      })),
    } as unknown as QuizAttemptRepository;
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(enrolment),
      updateProgress: vi.fn().mockImplementation(async (_id, progress) => ({
        ...enrolment,
        ...progress,
      })),
    } as unknown as EnrolmentRepository;
    const lessonLogs = {
      countDeliveredForWeek: vi.fn().mockResolvedValue(5),
    } as unknown as LessonLogRepository;

    const service = new QuizService(
      quizzes,
      attempts,
      enrolments,
      lessonLogs,
      undefined,
      remediation
    );

    const status = await service.getUnlockStatus("user-1", "course-1", 1);
    expect(status.blocked).toBe(false);
    expect(status.supervisedRetestAvailable).toBe(true);
    expect(status.attemptsRemaining).toBe(1);

    const result = await service.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "C"],
      channel: "ussd",
    });
    expect(result.ok && result.passed).toBe(true);
    if (!result.ok) return;
    expect(remediation.markPassed).toHaveBeenCalledWith("user-1", "quiz-1");
    expect(attempts.createAttempt).toHaveBeenCalledWith(
      expect.objectContaining({ attemptNumber: 3, answers: ["C", "C", "C", "C", "C"] })
    );
  });

  it("rejects when not unlocked", async () => {
    const { service } = buildService({ deliveredCount: 3 });
    const result = await service.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "C"],
      channel: "ussd",
    });
    expect(result).toEqual({ ok: false, reason: "not_unlocked" });
  });

  it("rejects when already passed", async () => {
    const { service } = buildService({ bestPassed: true });
    const result = await service.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "C"],
      channel: "ussd",
    });
    expect(result).toEqual({ ok: false, reason: "already_passed" });
  });

  it("rejects max attempts", async () => {
    const { service } = buildService({ attemptCount: 2 });
    const result = await service.submitAttempt({
      userId: "user-1",
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "C"],
      channel: "ussd",
    });
    expect(result).toEqual({ ok: false, reason: "max_attempts" });
  });
});
