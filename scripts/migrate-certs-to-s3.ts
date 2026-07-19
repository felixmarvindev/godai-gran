/**
 * Migrate local certificate PDFs into S3/MinIO and update certificates.pdf_url (S9-08).
 *
 * Usage:
 *   CERT_STORAGE=s3 CERT_S3_BUCKET=gran-certs CERT_S3_ENDPOINT=http://127.0.0.1:9000 \
 *   AWS_ACCESS_KEY_ID=minioadmin AWS_SECRET_ACCESS_KEY=minioadmin \
 *   npx tsx scripts/migrate-certs-to-s3.ts
 *
 * Options:
 *   --dry-run   List files that would migrate without uploading or DB updates
 */
import { PrismaClient } from "@prisma/client";
import {
  createCertificateStorage,
  createS3ClientFromEnv,
  ensureCertificateBucket,
  listLocalCertificateFiles,
  migrateLocalCertificatesToS3,
  S3CertificateStorage,
} from "@godai/gran";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const localDir =
    process.env.CERT_STORAGE_DIR?.trim() ||
    `${process.cwd().replace(/\\/g, "/")}/data/certificates`;

  const files = await listLocalCertificateFiles(localDir);
  console.info(
    JSON.stringify({ level: "info", message: "local cert scan", count: files.length, localDir })
  );

  if (files.length === 0) {
    return;
  }

  if (dryRun) {
    for (const f of files) {
      console.info(
        JSON.stringify({
          level: "info",
          message: "would migrate",
          userId: f.userId,
          certificateCode: f.certificateCode,
          path: f.absolutePath,
        })
      );
    }
    return;
  }

  const storage = createCertificateStorage({
    CERT_STORAGE: "s3",
    CERT_S3_BUCKET: process.env.CERT_S3_BUCKET,
    CERT_S3_ENDPOINT: process.env.CERT_S3_ENDPOINT,
    CERT_S3_PREFIX: process.env.CERT_S3_PREFIX,
    CERT_S3_FORCE_PATH_STYLE: process.env.CERT_S3_FORCE_PATH_STYLE,
    CERT_PUBLIC_BASE_URL: process.env.CERT_PUBLIC_BASE_URL,
    AWS_REGION: process.env.AWS_REGION,
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
  });

  if (!(storage instanceof S3CertificateStorage)) {
    throw new Error("Expected S3CertificateStorage — set CERT_STORAGE=s3 and CERT_S3_BUCKET");
  }

  const bucket = process.env.CERT_S3_BUCKET!.trim();
  await ensureCertificateBucket(createS3ClientFromEnv(process.env), bucket);

  const migrated = await migrateLocalCertificatesToS3(localDir, storage);
  const prisma = new PrismaClient();
  try {
    let updated = 0;
    for (const row of migrated) {
      const result = await prisma.certificate.updateMany({
        where: {
          userId: row.userId,
          certificateCode: row.certificateCode,
        },
        data: { pdfUrl: row.url },
      });
      updated += result.count;
    }
    console.info(
      JSON.stringify({
        level: "info",
        message: "migration complete",
        uploaded: migrated.length,
        dbRowsUpdated: updated,
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
