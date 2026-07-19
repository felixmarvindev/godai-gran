import { countWords, LESSON_WORD_COUNT_MAX, LESSON_WORD_COUNT_MIN } from "@godai/gran";

export type ExpandLessonInput = {
  title: string;
  stubBody: string;
  weekNumber: number;
  weekTopic: string;
  courseOverview: string;
};

/**
 * Offline studio draft when LLM_API_KEY is unset (S8-12).
 * Produces a Kenya avocado training expansion in the 160–300 word band from stub + week topic.
 */
export function expandLessonDeterministically(input: ExpandLessonInput): string {
  const stub = input.stubBody.trim().replace(/\s+/g, " ");
  const paragraphs = [
    stub,
    `This lesson is part of Week ${input.weekNumber}: ${input.weekTopic}. GRAN trains smallholder and commercial avocado farmers in Kenya to raise farm-gate quality, reduce post-harvest losses, and earn more reliable buyer relationships across the value chain.`,
    `Start by applying today's idea on your own trees and harvest records. Walk your orchard, note fruit maturity and defects, and talk with your broker or aggregator about what buyers reject. Quality that begins on the farm protects every actor who handles your fruit after you.`,
    `Keep practices simple and consistent: harvest only mature fruit in the right season, handle gently to avoid cuts and bruises, sort carefully, and keep records of volumes and buyer feedback. Safe, responsible farming and clear communication build the trust that unlocks better prices.`,
    `Before the next lesson, write one action you will take this week and one quality problem you will watch for. Small daily improvements compound into stronger market access for Murang'a, Kisii, and other avocado counties.`,
  ];

  let body = paragraphs.join("\n\n");
  let words = countWords(body);

  const filler =
    " Remember: exporters and processors pay for consistency. Immature, diseased, or poorly handled avocados waste labour and fertiliser. Follow county extension and HCDA season guidance, and never rush harvest to chase a bad price.";

  while (words < LESSON_WORD_COUNT_MIN) {
    body = `${body}${filler}`;
    words = countWords(body);
  }

  if (words > LESSON_WORD_COUNT_MAX) {
    const parts = body.split(/\s+/);
    body = parts.slice(0, LESSON_WORD_COUNT_MAX).join(" ");
  }

  return body.trim();
}
