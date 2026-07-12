import { PrismaClient } from "@prisma/client";
import { seedChannelProviders } from "./seeds/channel-providers.js";
import { seedCourse } from "./seeds/course.js";
import { seedLocations } from "./seeds/locations.js";
import { seedQuizzes } from "./seeds/quizzes.js";
import { seedVerticals } from "./seeds/verticals.js";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding reference data (S0-41, S0-42, S0-43, S0-58)...");

  await seedChannelProviders(prisma);
  console.log("  channel_providers: meta_whatsapp_primary, africas_talking_ussd, vaspro_sms");

  const verticalId = await seedVerticals(prisma);
  console.log("  verticals: farm-ops");

  const locationStats = await seedLocations(prisma);
  const wardCount = await prisma.location.count({ where: { level: 3 } });
  const subcountyCount = await prisma.location.count({ where: { level: 2 } });
  console.log(
    `  locations: ${locationStats.counties} counties, ${subcountyCount} subcounties (${locationStats.subcounties} admin + ${locationStats.constituenciesAdded} from ward source), ${wardCount} wards`
  );

  const courseId = await seedCourse(prisma, verticalId);
  const lessonCount = await prisma.lesson.count({ where: { courseId } });
  console.log(`  course: Commercial Avocado Farming (${lessonCount} lessons)`);

  await seedQuizzes(prisma, courseId);
  const quizCount = await prisma.quiz.count({ where: { courseId } });
  const questionCount = await prisma.quizQuestion.count({
    where: { quiz: { courseId } },
  });
  console.log(`  quizzes: ${quizCount} weeks, ${questionCount} questions`);

  console.log("Seed complete.");
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
