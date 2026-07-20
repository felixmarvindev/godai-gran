/**
 * Sync wiki quiz markdown from REVIEWED_MCQ_BANK (S9-10).
 * Usage: npx tsx scripts/sync-quiz-markdown-from-bank.ts
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AVOCADO_WEEK_TOPICS } from "../apps/api/src/content/course-context.js";
import { REVIEWED_MCQ_BANK } from "../apps/api/src/content/reviewed-mcq-bank.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "../wiki/content/avocado-farming/quizzes");

function renderQuiz(week: number): string {
  const topic = AVOCADO_WEEK_TOPICS[week] ?? `Week ${week}`;
  const bank = REVIEWED_MCQ_BANK[week];
  if (!bank || bank.length !== 5) {
    throw new Error(`Missing bank for week ${week}`);
  }

  const questions = bank
    .map((q) => {
      const opts = q.options.map((o, i) => `${i + 1}. ${o.text}`).join("\n");
      const correct = q.options.find((o) => o.isCorrect)?.label ?? "?";
      return `**Q${q.position}:** ${q.prompt}\n\n${opts}\n\n**Correct answer:** ${correct}`;
    })
    .join("\n\n");

  return `# Week ${week} Quiz

- **Topic:** ${topic}
- **Questions:** 5 MCQ (reviewed S9-10 studio bank; agronomist field review pending)
- **Pass mark:** 80% (4/5 correct) to advance to next week
- **Retakes:** Max 1 retake per week

## Questions

${questions}

## CMS note

Seeded via \`REVIEWED_MCQ_BANK\` / \`npm run db:seed\`. Expert edit rate logged on PATCH (\`admin.quiz.mcq_reviewed\`). Agronomist sign-off still required before treating as field-final.
`;
}

async function main() {
  for (let week = 1; week <= 10; week += 1) {
    const file = path.join(OUT_DIR, `week-${String(week).padStart(2, "0")}-quiz.md`);
    await writeFile(file, renderQuiz(week), "utf8");
    console.log(`wrote ${path.basename(file)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
