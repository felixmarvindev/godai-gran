/**
 * Backfill national_id → AES-GCM ciphertext + national_id_hash (S8-04).
 *
 * Usage (with DATABASE_URL + NATIONAL_ID_KEY set):
 *   npx tsx prisma/scripts/backfill-national-id.ts
 *
 * Idempotent: skips rows already prefixed with `v1:`.
 */
import { PrismaClient } from "@prisma/client";
import { createNationalIdCrypto, DEV_NATIONAL_ID_KEY } from "@godai/platform-kernel";

async function main(): Promise<void> {
  const secret = process.env.NATIONAL_ID_KEY ?? DEV_NATIONAL_ID_KEY;
  if (!process.env.NATIONAL_ID_KEY && process.env.NODE_ENV === "production") {
    throw new Error("NATIONAL_ID_KEY is required for production backfill");
  }

  const crypto = createNationalIdCrypto(secret);
  const prisma = new PrismaClient();

  const users = await prisma.user.findMany({
    where: { nationalId: { not: null } },
    select: { id: true, nationalId: true, nationalIdHash: true },
  });

  let updated = 0;
  let skipped = 0;

  for (const user of users) {
    if (!user.nationalId) {
      skipped += 1;
      continue;
    }
    if (crypto.isEncrypted(user.nationalId) && user.nationalIdHash) {
      skipped += 1;
      continue;
    }

    const plaintext = crypto.isEncrypted(user.nationalId)
      ? crypto.decrypt(user.nationalId)
      : user.nationalId;
    const nationalIdHash = crypto.hash(plaintext);
    const nationalId = crypto.isEncrypted(user.nationalId)
      ? user.nationalId
      : crypto.encrypt(plaintext);

    await prisma.user.update({
      where: { id: user.id },
      data: { nationalId, nationalIdHash },
    });
    updated += 1;
  }

  console.info(
    JSON.stringify({
      level: "info",
      message: "national_id backfill complete",
      updated,
      skipped,
      total: users.length,
    })
  );

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  process.exitCode = 1;
});
