import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Sprint 0 seed stub (S0-39).
  // Follow-up seeds (S0-41, S0-42, S0-43, S0-58) will populate locations/course/quiz/verticals.
  await prisma.$connect();
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

