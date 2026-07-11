/**
 * Import avocado lessons from wiki/content into PostgreSQL.
 *
 * Usage:
 *   npx tsx scripts/import-lessons.ts
 *   npx tsx scripts/import-lessons.ts --weeks 1-2 --publish --allow-short
 *   npm run import:lessons -- --weeks 1-2 --publish --allow-short
 *
 * Agronomist review is a manual gate before production publish (S0-45).
 * --allow-short bypasses 160–300 word check for stub content (dev only).
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { AVOCADO_COURSE_SLUG, chunkLessonForUssd, validateLessonForPublish } from "@godai/gran";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DEFAULT_LESSONS_DIR = path.join(ROOT, "wiki/content/avocado-farming/lessons");

type ParsedLesson = {
  fileName: string;
  weekNumber: number;
  dayOfWeek: number;
  lessonNumber: number;
  title: string;
  bodyText: string;
};

function parseArgs(argv: string[]) {
  let weeks: { from: number; to: number } | null = null;
  let publish = false;
  let allowShort = false;
  let lessonsDir = DEFAULT_LESSONS_DIR;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--publish") publish = true;
    else if (arg === "--allow-short") allowShort = true;
    else if (arg.startsWith("--weeks=")) {
      const match = /^(\d+)-(\d+)$/.exec(arg.slice("--weeks=".length));
      if (!match) throw new Error("--weeks must be like 1-2");
      weeks = { from: Number(match[1]), to: Number(match[2]) };
    } else if (arg === "--weeks" && argv[i + 1]) {
      const match = /^(\d+)-(\d+)$/.exec(argv[++i]!);
      if (!match) throw new Error("--weeks must be like 1-2");
      weeks = { from: Number(match[1]), to: Number(match[2]) };
    } else if (arg.startsWith("--dir=")) {
      lessonsDir = path.resolve(arg.slice("--dir=".length));
    } else if (arg === "--dir" && argv[i + 1]) {
      lessonsDir = path.resolve(argv[++i]!);
    } else if (/^\d+-\d+$/.test(arg)) {
      const match = /^(\d+)-(\d+)$/.exec(arg)!;
      weeks = { from: Number(match[1]), to: Number(match[2]) };
    } else if (arg === "--help") {
      console.log(`Usage: import-lessons [--weeks=1-2] [--publish] [--allow-short] [--dir=PATH]
  --publish      Set status=published when validation passes
  --allow-short  Allow publish of stub lessons under 160 words (dev only)
  --weeks=N-M    Only import lessons in week range

Examples:
  npm run import:lessons -- --weeks=1-2 --publish --allow-short
  npx tsx scripts/import-lessons.ts --weeks=1-2 --publish --allow-short

Agronomist review required before pilot publish (S0-45 / OQ-07).`);
      process.exit(0);
    }
  }

  return { weeks, publish, allowShort, lessonsDir };
}

function parseLessonMarkdown(fileName: string, raw: string): ParsedLesson | null {
  const nameMatch = /^week-(\d+)-lesson-(\d+)\.md$/i.exec(fileName);
  if (!nameMatch) return null;

  const weekNumber = Number(nameMatch[1]);
  const dayOfWeek = Number(nameMatch[2]);
  const lessonNumber = (weekNumber - 1) * 5 + dayOfWeek;

  const titleMatch = /^#\s+(.+)$/m.exec(raw);
  const title = titleMatch?.[1]?.trim() ?? `Week ${weekNumber}, Lesson ${dayOfWeek}`;

  const bodyMatch = /##\s+Lesson body\s*\n+([\s\S]*?)(?=\n##\s+|$)/i.exec(raw);
  const bodyText = (bodyMatch?.[1] ?? "").trim();

  return { fileName, weekNumber, dayOfWeek, lessonNumber, title, bodyText };
}

async function main() {
  const { weeks, publish, allowShort, lessonsDir } = parseArgs(process.argv.slice(2));
  const prisma = new PrismaClient();

  try {
    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    if (!course) {
      throw new Error(`Course ${AVOCADO_COURSE_SLUG} not found — run npm run db:seed`);
    }

    const files = (await readdir(lessonsDir)).filter((f) => f.endsWith(".md")).sort();

    let imported = 0;
    let published = 0;
    let skippedPublish = 0;

    for (const fileName of files) {
      const parsed = parseLessonMarkdown(
        fileName,
        await readFile(path.join(lessonsDir, fileName), "utf8")
      );
      if (!parsed) continue;
      if (weeks && (parsed.weekNumber < weeks.from || parsed.weekNumber > weeks.to)) {
        continue;
      }
      if (!parsed.bodyText) {
        console.warn(`skip empty body: ${fileName}`);
        continue;
      }

      const ussdScreens = chunkLessonForUssd(parsed.bodyText);
      const validation = validateLessonForPublish(parsed.bodyText, { allowShort });
      const shouldPublish = publish && validation.ok;

      if (publish && !validation.ok) {
        console.warn(`not publishing ${fileName}: ${validation.reason}`);
        skippedPublish += 1;
      }

      await prisma.lesson.upsert({
        where: {
          courseId_lessonNumber: {
            courseId: course.id,
            lessonNumber: parsed.lessonNumber,
          },
        },
        update: {
          title: parsed.title,
          bodyText: parsed.bodyText,
          weekNumber: parsed.weekNumber,
          dayOfWeek: parsed.dayOfWeek,
          ussdScreens,
          verticalId: course.verticalId,
          templateLogicalId: "gran_lesson_delivery",
          ...(shouldPublish ? { status: "published" as const, publishedAt: new Date() } : {}),
        },
        create: {
          courseId: course.id,
          weekNumber: parsed.weekNumber,
          lessonNumber: parsed.lessonNumber,
          dayOfWeek: parsed.dayOfWeek,
          verticalId: course.verticalId,
          title: parsed.title,
          bodyText: parsed.bodyText,
          ussdScreens,
          templateLogicalId: "gran_lesson_delivery",
          status: shouldPublish ? "published" : "draft",
          publishedAt: shouldPublish ? new Date() : null,
        },
      });

      imported += 1;
      if (shouldPublish) published += 1;
    }

    console.log(
      JSON.stringify({
        level: "info",
        message: "Lesson import complete",
        courseSlug: AVOCADO_COURSE_SLUG,
        imported,
        published,
        skippedPublish,
        publishRequested: publish,
        allowShort,
        weeks,
      })
    );

    if (publish && !allowShort && skippedPublish > 0) {
      console.log(
        "Tip: stub lessons need expansion (OQ-07) or re-run with --allow-short for weeks 1–2 dev publish."
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
