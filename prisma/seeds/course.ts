import type { PrismaClient } from "@prisma/client";
import { LessonStatus } from "@prisma/client";

export const AVOCADO_COURSE_SLUG = "avocado-farming";
const COURSE_TITLE = "Commercial Avocado Farming";

const WEEK_TOPICS = [
  "Introduction to the Avocado Value Chain",
  "Understanding Avocado Quality",
  "Harvesting Best Practices",
  "Sorting, Grading & Post-Harvest Handling",
  "Crop Health & Pest Management",
  "Safe Spraying Practices",
  "Record Keeping & Traceability",
  "Market Access & Pricing",
  "Transparency, Weighing & Communication",
  "Farm Business & Financial Management",
] as const;

export async function seedCourse(prisma: PrismaClient, verticalId: string): Promise<string> {
  const course = await prisma.course.upsert({
    where: { slug: AVOCADO_COURSE_SLUG },
    update: {
      title: COURSE_TITLE,
      category: "Horticulture",
      durationWeeks: 10,
      totalLessons: 50,
      lessonsPerWeek: 5,
      passMarkPct: 70,
      minAssignments: 7,
      verticalId,
      status: "published",
    },
    create: {
      verticalId,
      slug: AVOCADO_COURSE_SLUG,
      title: COURSE_TITLE,
      category: "Horticulture",
      durationWeeks: 10,
      totalLessons: 50,
      lessonsPerWeek: 5,
      passMarkPct: 70,
      minAssignments: 7,
      status: "published",
    },
  });

  for (let week = 1; week <= 10; week += 1) {
    const topic = WEEK_TOPICS[week - 1];
    for (let day = 1; day <= 5; day += 1) {
      const lessonNumber = (week - 1) * 5 + day;
      const title = `Week ${week}, Lesson ${day}: ${topic}`;

      await prisma.lesson.upsert({
        where: {
          courseId_lessonNumber: {
            courseId: course.id,
            lessonNumber,
          },
        },
        update: {
          title,
          weekNumber: week,
          dayOfWeek: day,
          verticalId,
          templateLogicalId: "gran_lesson_delivery",
        },
        create: {
          courseId: course.id,
          weekNumber: week,
          lessonNumber,
          dayOfWeek: day,
          verticalId,
          title,
          bodyText:
            "Lesson stub — expand to 160–300 words in CMS before publish. See wiki/content/avocado-farming/lessons/.",
          status: LessonStatus.draft,
          templateLogicalId: "gran_lesson_delivery",
        },
      });
    }
  }

  return course.id;
}
