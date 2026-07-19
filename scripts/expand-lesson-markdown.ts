/**
 * Expand avocado lesson stubs in wiki markdown to 160–300 words (S8-12 studio).
 *
 * Usage:
 *   npx tsx scripts/expand-lesson-markdown.ts --weeks=1-2
 *   npm run expand:lessons -- --weeks=1-2
 *
 * Uses deterministic expander by default; set LLM_API_KEY for live LLM.
 * Then: npm run import:lessons -- --weeks=1-2 --publish
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { countWords, validateLessonForPublish } from "@godai/gran";
import {
  AVOCADO_WEEK_TOPICS,
  DEFAULT_COURSE_OVERVIEW,
} from "../apps/api/src/content/course-context.js";
import { expandLessonDraft } from "../apps/api/src/content/expand-lesson.js";
import { createOpenAiCompatibleLlmClient } from "../apps/api/src/content/openai-compatible-llm.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DEFAULT_LESSONS_DIR = path.join(ROOT, "wiki/content/avocado-farming/lessons");

function parseArgs(argv: string[]) {
  let weeks = { from: 1, to: 2 };
  let lessonsDir = DEFAULT_LESSONS_DIR;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg.startsWith("--weeks=")) {
      const match = /^(\d+)-(\d+)$/.exec(arg.slice("--weeks=".length));
      if (!match) throw new Error("--weeks must be like 1-2");
      weeks = { from: Number(match[1]), to: Number(match[2]) };
    } else if (arg === "--weeks" && argv[i + 1]) {
      const match = /^(\d+)-(\d+)$/.exec(argv[++i]!);
      if (!match) throw new Error("--weeks must be like 1-2");
      weeks = { from: Number(match[1]), to: Number(match[2]) };
    } else if (arg.startsWith("--dir=")) {
      lessonsDir = path.resolve(arg.slice("--dir=".length));
    }
  }
  return { weeks, lessonsDir };
}

function parseLessonFile(fileName: string, raw: string) {
  const nameMatch = /^week-(\d+)-lesson-(\d+)\.md$/i.exec(fileName);
  if (!nameMatch) return null;
  const weekNumber = Number(nameMatch[1]);
  const titleMatch = /^#\s+(.+)$/m.exec(raw);
  const title = titleMatch?.[1]?.trim() ?? `Week ${weekNumber}`;
  const bodyMatch = /##\s+Lesson body\s*\n+([\s\S]*?)(?=\n##\s+|$)/i.exec(raw);
  const bodyText = (bodyMatch?.[1] ?? "").trim();
  return { weekNumber, title, bodyText };
}

function replaceLessonBody(raw: string, newBody: string, wordCount: number): string {
  const note = `**Word count note:** Studio-expanded to ${wordCount} words (S8-12; 160–300 CMS band).`;
  let next = raw.replace(/\*\*Word count note:\*\*[^\n]*/i, note);
  next = next.replace(/(##\s+Lesson body\s*\n+)([\s\S]*?)(?=\n##\s+|$)/i, `$1${newBody}\n\n`);
  return next;
}

async function main() {
  const { weeks, lessonsDir } = parseArgs(process.argv.slice(2));
  const llm = process.env.LLM_API_KEY
    ? createOpenAiCompatibleLlmClient({
        apiKey: process.env.LLM_API_KEY,
        baseUrl: process.env.LLM_BASE_URL,
        model: process.env.LLM_MODEL,
        providerName: process.env.LLM_PROVIDER,
      })
    : null;

  const files = (await readdir(lessonsDir)).filter((f) => f.endsWith(".md")).sort();
  let updated = 0;

  for (const fileName of files) {
    const full = path.join(lessonsDir, fileName);
    const raw = await readFile(full, "utf8");
    const parsed = parseLessonFile(fileName, raw);
    if (!parsed) continue;
    if (parsed.weekNumber < weeks.from || parsed.weekNumber > weeks.to) continue;

    const existingCheck = validateLessonForPublish(parsed.bodyText);
    if (existingCheck.ok) {
      console.log(`skip (already ${existingCheck.wordCount} words): ${fileName}`);
      continue;
    }

    const expansion = await expandLessonDraft(
      {
        title: parsed.title,
        stubBody: parsed.bodyText,
        weekNumber: parsed.weekNumber,
        weekTopic: AVOCADO_WEEK_TOPICS[parsed.weekNumber] ?? `Week ${parsed.weekNumber}`,
        courseOverview: DEFAULT_COURSE_OVERVIEW,
      },
      llm
    );

    const check = validateLessonForPublish(expansion.bodyText);
    if (!check.ok) {
      throw new Error(`${fileName}: expand failed validation: ${check.reason}`);
    }

    await writeFile(full, replaceLessonBody(raw, expansion.bodyText, check.wordCount), "utf8");
    console.log(
      `expanded ${fileName}: ${countWords(parsed.bodyText)} → ${check.wordCount} words (${expansion.provider})`
    );
    updated += 1;
  }

  console.log(
    `Done. Updated ${updated} lesson file(s). Next: npm run import:lessons -- --weeks=${weeks.from}-${weeks.to} --publish`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
