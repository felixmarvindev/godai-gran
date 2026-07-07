import type { PrismaClient } from "@prisma/client";

const PLACEHOLDER_OPTIONS = [
  { label: "A", text: "Option A (stub)", is_correct: false },
  { label: "B", text: "Option B (stub)", is_correct: false },
  { label: "C", text: "Option C (correct stub)", is_correct: true },
] as const;

export async function seedQuizzes(
  prisma: PrismaClient,
  courseId: string,
): Promise<void> {
  for (let week = 1; week <= 10; week += 1) {
    const quiz = await prisma.quiz.upsert({
      where: {
        courseId_weekNumber: { courseId, weekNumber: week },
      },
      update: {},
      create: { courseId, weekNumber: week },
    });

    for (let position = 1; position <= 5; position += 1) {
      const existing = await prisma.quizQuestion.findFirst({
        where: { quizId: quiz.id, position },
      });

      if (existing) {
        await prisma.quizQuestion.update({
          where: { id: existing.id },
          data: {
            prompt: `Week ${week} quiz question ${position} (stub — add CMS copy)`,
            options: [...PLACEHOLDER_OPTIONS],
          },
        });
      } else {
        await prisma.quizQuestion.create({
          data: {
            quizId: quiz.id,
            position,
            prompt: `Week ${week} quiz question ${position} (stub — add CMS copy)`,
            options: [...PLACEHOLDER_OPTIONS],
          },
        });
      }
    }
  }
}
