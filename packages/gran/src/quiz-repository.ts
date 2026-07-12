import type { Quiz, QuizQuestion, PrismaClient } from "@prisma/client";
import type { QuizDto, QuizQuestionDto, QuizOption } from "./types.js";

function parseOptions(value: unknown): QuizOption[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const options: QuizOption[] = [];
  for (const item of value) {
    if (
      typeof item !== "object" ||
      item === null ||
      !("label" in item) ||
      !("text" in item) ||
      !("is_correct" in item)
    ) {
      continue;
    }
    const label = (item as { label: unknown }).label;
    const text = (item as { text: unknown }).text;
    const isCorrect = (item as { is_correct: unknown }).is_correct;
    if (typeof label !== "string" || typeof text !== "string" || typeof isCorrect !== "boolean") {
      continue;
    }
    options.push({ label, text, isCorrect });
  }
  return options;
}

function toQuizDto(quiz: Quiz): QuizDto {
  return {
    id: quiz.id,
    courseId: quiz.courseId,
    weekNumber: quiz.weekNumber,
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
  };
}

function toQuestionDto(question: QuizQuestion): QuizQuestionDto {
  return {
    id: question.id,
    quizId: question.quizId,
    position: question.position,
    prompt: question.prompt,
    options: parseOptions(question.options),
    createdAt: question.createdAt,
    updatedAt: question.updatedAt,
  };
}

export class QuizRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(quizId: string): Promise<QuizDto | null> {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId } });
    return quiz ? toQuizDto(quiz) : null;
  }

  async findQuizByCourseWeek(courseId: string, weekNumber: number): Promise<QuizDto | null> {
    const quiz = await this.prisma.quiz.findUnique({
      where: { courseId_weekNumber: { courseId, weekNumber } },
    });
    return quiz ? toQuizDto(quiz) : null;
  }

  async listQuestions(quizId: string): Promise<QuizQuestionDto[]> {
    const questions = await this.prisma.quizQuestion.findMany({
      where: { quizId },
      orderBy: { position: "asc" },
    });
    return questions.map(toQuestionDto);
  }

  async findQuestionById(questionId: string): Promise<QuizQuestionDto | null> {
    const question = await this.prisma.quizQuestion.findUnique({ where: { id: questionId } });
    return question ? toQuestionDto(question) : null;
  }

  /** Admin patch question prompt/options (S6-12). Options stored as `{label,text,is_correct}`. */
  async updateQuestion(
    questionId: string,
    input: { prompt?: string; options?: QuizOption[] }
  ): Promise<QuizQuestionDto | null> {
    const existing = await this.findQuestionById(questionId);
    if (!existing) {
      return null;
    }
    const data: {
      prompt?: string;
      options?: Array<{ label: string; text: string; is_correct: boolean }>;
    } = {};
    if (input.prompt !== undefined) {
      data.prompt = input.prompt;
    }
    if (input.options !== undefined) {
      data.options = input.options.map((o) => ({
        label: o.label,
        text: o.text,
        is_correct: o.isCorrect,
      }));
    }
    if (Object.keys(data).length === 0) {
      return existing;
    }
    const updated = await this.prisma.quizQuestion.update({
      where: { id: questionId },
      data,
    });
    return toQuestionDto(updated);
  }
}
