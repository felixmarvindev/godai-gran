import type { PrismaClient } from "@prisma/client";
import { REVIEWED_MCQ_BANK, optionsForDb } from "../../apps/api/src/content/reviewed-mcq-bank.js";

/**
 * Seed 10 weekly quizzes × 5 MCQs (S0-43 / S8-13 / S9-10).
 * Source of truth: apps/api/src/content/reviewed-mcq-bank.ts
 */
export async function seedQuizzes(prisma: PrismaClient, courseId: string): Promise<void> {
  for (let week = 1; week <= 10; week += 1) {
    const quiz = await prisma.quiz.upsert({
      where: {
        courseId_weekNumber: { courseId, weekNumber: week },
      },
      update: {},
      create: { courseId, weekNumber: week },
    });

    const bank = REVIEWED_MCQ_BANK[week];
    if (!bank || bank.length !== 5) {
      throw new Error(`REVIEWED_MCQ_BANK missing 5 questions for week ${week}`);
    }

    for (const item of bank) {
      const prompt = item.prompt;
      const options = optionsForDb(item.options);

      const existing = await prisma.quizQuestion.findFirst({
        where: { quizId: quiz.id, position: item.position },
      });

      if (existing) {
        await prisma.quizQuestion.update({
          where: { id: existing.id },
          data: { prompt, options },
        });
      } else {
        await prisma.quizQuestion.create({
          data: {
            quizId: quiz.id,
            position: item.position,
            prompt,
            options,
          },
        });
      }
    }
  }
}
