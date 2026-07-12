import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type StoredCertificate = {
  /** Public or file URL stored on certificates.pdf_url */
  url: string;
  /** Absolute path when using local filesystem storage */
  absolutePath?: string;
};

export interface CertificateStorage {
  /**
   * Persist PDF bytes; returns a URL suitable for certificates.pdf_url and WA template.
   */
  put(input: {
    certificateCode: string;
    userId: string;
    courseId: string;
    body: Buffer;
  }): Promise<StoredCertificate>;
}

/**
 * Local filesystem storage (S6-04 default when S3 not provisioned).
 * Files under `{baseDir}/{userId}/{certificateCode}.pdf`.
 * URL form: `file://…` or `CERT_PUBLIC_BASE_URL/...` when set.
 */
export class LocalCertificateStorage implements CertificateStorage {
  constructor(
    private readonly baseDir: string,
    private readonly publicBaseUrl?: string
  ) {}

  async put(input: {
    certificateCode: string;
    userId: string;
    courseId: string;
    body: Buffer;
  }): Promise<StoredCertificate> {
    const dir = path.join(this.baseDir, input.userId);
    await mkdir(dir, { recursive: true });
    const absolutePath = path.join(dir, `${input.certificateCode}.pdf`);
    await writeFile(absolutePath, input.body);

    if (this.publicBaseUrl) {
      const base = this.publicBaseUrl.replace(/\/$/, "");
      return {
        url: `${base}/${input.userId}/${input.certificateCode}.pdf`,
        absolutePath,
      };
    }

    const fileUrl = pathToFileUrl(absolutePath);
    return { url: fileUrl, absolutePath };
  }
}

/**
 * S3-ready stub — throws until S0-11 / AWS credentials are wired.
 * Keep interface so production can swap without changing issue service.
 */
export class S3CertificateStorage implements CertificateStorage {
  constructor(private readonly bucket: string) {}

  async put(input: {
    certificateCode: string;
    userId: string;
    courseId: string;
    body: Buffer;
  }): Promise<StoredCertificate> {
    void input;
    void this.bucket;
    throw new Error(
      "S3CertificateStorage not configured — set CERT_STORAGE=local or implement S3 put (S0-11)"
    );
  }
}

export function createCertificateStorage(env: {
  CERT_STORAGE?: string;
  CERT_STORAGE_DIR?: string;
  CERT_PUBLIC_BASE_URL?: string;
  CERT_S3_BUCKET?: string;
  AWS_REGION?: string;
}): CertificateStorage {
  const mode = (env.CERT_STORAGE ?? "local").toLowerCase();
  if (mode === "s3") {
    const bucket = env.CERT_S3_BUCKET?.trim();
    if (!bucket) {
      throw new Error("CERT_S3_BUCKET required when CERT_STORAGE=s3");
    }
    void env.AWS_REGION;
    return new S3CertificateStorage(bucket);
  }
  const dir = env.CERT_STORAGE_DIR?.trim() || path.join(process.cwd(), "data", "certificates");
  return new LocalCertificateStorage(dir, env.CERT_PUBLIC_BASE_URL?.trim() || undefined);
}

function pathToFileUrl(absolutePath: string): string {
  const normalized = absolutePath.replace(/\\/g, "/");
  if (/^[A-Za-z]:\//.test(normalized)) {
    return `file:///${normalized}`;
  }
  return `file://${normalized.startsWith("/") ? "" : "/"}${normalized}`;
}
