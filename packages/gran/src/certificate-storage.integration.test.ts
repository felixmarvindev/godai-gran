import { describe, expect, it } from "vitest";
import { createS3ClientFromEnv, ensureCertificateBucket, S3CertificateStorage } from "@godai/gran";

const endpoint = process.env.CERT_S3_ENDPOINT?.trim();
const bucket = process.env.CERT_S3_BUCKET?.trim() || "gran-certs";
const runIntegration = Boolean(endpoint);

describe.skipIf(!runIntegration)("S3 certificate storage integration (S9-08 / MinIO)", () => {
  it("issues put then get round-trip against S3-compatible endpoint", async () => {
    const client = createS3ClientFromEnv({
      CERT_S3_ENDPOINT: endpoint,
      CERT_S3_FORCE_PATH_STYLE: "true",
      AWS_REGION: process.env.AWS_REGION || "us-east-1",
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || "minioadmin",
      AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || "minioadmin",
    });
    await ensureCertificateBucket(client, bucket);

    const storage = new S3CertificateStorage({
      client,
      bucket,
      publicBaseUrl: process.env.CERT_PUBLIC_BASE_URL || `${endpoint}/${bucket}`,
      keyPrefix: "it",
    });

    const code = `GRAN-AVO-IT${Date.now().toString(16).slice(-6).toUpperCase()}`;
    const body = Buffer.from(`%PDF-1.4\n% integration ${code}\n`);
    const stored = await storage.put({
      userId: "it-user",
      courseId: "it-course",
      certificateCode: code,
      body,
    });

    expect(stored.url).toContain(code);
    const fetched = await storage.get({ userId: "it-user", certificateCode: code });
    expect(fetched?.equals(body)).toBe(true);
  });
});
