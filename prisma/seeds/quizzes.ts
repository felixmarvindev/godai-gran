import type { PrismaClient } from "@prisma/client";

const PLACEHOLDER_OPTIONS = [
  { label: "A", text: "Option A (stub)", is_correct: false },
  { label: "B", text: "Option B (stub)", is_correct: false },
  { label: "C", text: "Option C (correct stub)", is_correct: true },
] as const;

/** Reviewed Weeks 1–2 MCQs (S8-13) — keep in sync with apps/api reviewed-mcq-bank. */
const REVIEWED_BY_WEEK: Record<
  number,
  Array<{
    position: number;
    prompt: string;
    options: Array<{ label: string; text: string; is_correct: boolean }>;
  }>
> = {
  1: [
    {
      position: 1,
      prompt: "Who earns from the avocado value chain?",
      options: [
        { label: "A", text: "Farmers only", is_correct: false },
        { label: "B", text: "Buyers only", is_correct: false },
        { label: "C", text: "Everyone in the chain", is_correct: true },
        { label: "D", text: "Exporters only", is_correct: false },
      ],
    },
    {
      position: 2,
      prompt: "Which actors are part of the avocado value chain?",
      options: [
        { label: "A", text: "Only farm workers", is_correct: false },
        {
          label: "B",
          text: "Farmers, brokers, aggregators, exporters and processors",
          is_correct: true,
        },
        { label: "C", text: "Only county offices", is_correct: false },
        { label: "D", text: "Only seed suppliers", is_correct: false },
      ],
    },
    {
      position: 3,
      prompt: "What happens when quality fails at any stage of the value chain?",
      options: [
        { label: "A", text: "Only the farmer loses money", is_correct: false },
        { label: "B", text: "Only exporters lose money", is_correct: false },
        { label: "C", text: "Everyone in the chain can lose money", is_correct: true },
        { label: "D", text: "Prices always stay the same", is_correct: false },
      ],
    },
    {
      position: 4,
      prompt: "Where does avocado quality begin for better buyer prices?",
      options: [
        { label: "A", text: "At the export warehouse only", is_correct: false },
        { label: "B", text: "On the farm", is_correct: true },
        { label: "C", text: "At the supermarket shelf", is_correct: false },
        { label: "D", text: "Only after grading overseas", is_correct: false },
      ],
    },
    {
      position: 5,
      prompt: "What is a practical goal of GRAN avocado training?",
      options: [
        {
          label: "A",
          text: "Sell better, lose less, and build trust with buyers",
          is_correct: true,
        },
        { label: "B", text: "Harvest as early as possible every week", is_correct: false },
        { label: "C", text: "Skip record-keeping to save time", is_correct: false },
        { label: "D", text: "Ignore broker feedback on rejects", is_correct: false },
      ],
    },
  ],
  2: [
    {
      position: 1,
      prompt: "Which avocado is most likely to be rejected by buyers?",
      options: [
        { label: "A", text: "Mature and well sized", is_correct: false },
        { label: "B", text: "Bruised or cut", is_correct: true },
        { label: "C", text: "Properly sorted", is_correct: false },
        { label: "D", text: "Free from pests", is_correct: false },
      ],
    },
    {
      position: 2,
      prompt: "What best describes a quality avocado for market?",
      options: [
        {
          label: "A",
          text: "Mature, well-sized, free from pests, disease, cuts and bruises",
          is_correct: true,
        },
        { label: "B", text: "Any fruit picked early to beat the season", is_correct: false },
        { label: "C", text: "Soft fruit only", is_correct: false },
        { label: "D", text: "Fruit mixed with damaged ones to fill crates", is_correct: false },
      ],
    },
    {
      position: 3,
      prompt: "When do many avocado losses occur?",
      options: [
        { label: "A", text: "Only after export", is_correct: false },
        {
          label: "B",
          text: "Before fruits reach buyers, from poor harvest and handling",
          is_correct: true,
        },
        { label: "C", text: "Only in overseas retail", is_correct: false },
        { label: "D", text: "Never if volume is high", is_correct: false },
      ],
    },
    {
      position: 4,
      prompt: "Why do markets care about safe and responsible farming?",
      options: [
        { label: "A", text: "It has no effect on sales", is_correct: false },
        {
          label: "B",
          text: "Good practices improve market access and buyer trust",
          is_correct: true,
        },
        { label: "C", text: "Only large estates need safe practices", is_correct: false },
        { label: "D", text: "Buyers never check quality", is_correct: false },
      ],
    },
    {
      position: 5,
      prompt: "Why should farmers follow approved HCDA harvest seasons?",
      options: [
        {
          label: "A",
          text: "Harvesting outside approved seasons may reduce market opportunities",
          is_correct: true,
        },
        { label: "B", text: "HCDA seasons only apply to maize", is_correct: false },
        { label: "C", text: "Season rules never affect prices", is_correct: false },
        { label: "D", text: "Export buyers ignore season windows", is_correct: false },
      ],
    },
  ],
};

export async function seedQuizzes(prisma: PrismaClient, courseId: string): Promise<void> {
  for (let week = 1; week <= 10; week += 1) {
    const quiz = await prisma.quiz.upsert({
      where: {
        courseId_weekNumber: { courseId, weekNumber: week },
      },
      update: {},
      create: { courseId, weekNumber: week },
    });

    const reviewed = REVIEWED_BY_WEEK[week];

    for (let position = 1; position <= 5; position += 1) {
      const bankItem = reviewed?.find((q) => q.position === position);
      const prompt =
        bankItem?.prompt ?? `Week ${week} quiz question ${position} (stub — add CMS copy)`;
      const options = bankItem?.options ?? [...PLACEHOLDER_OPTIONS];

      const existing = await prisma.quizQuestion.findFirst({
        where: { quizId: quiz.id, position },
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
            position,
            prompt,
            options,
          },
        });
      }
    }
  }
}
