import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";

export type StoredCertificate = {
  /** Public or file URL stored on certificates.pdf_url */
  url: string;
  /** Absolute path when using local filesystem storage */
  absolutePath?: string;
  /** Object key when using S3-compatible storage */
  objectKey?: string;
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

  /**
   * Fetch PDF bytes previously stored for user + code (S9-08).
   */
  get(input: { userId: string; certificateCode: string }): Promise<Buffer | null>;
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
    void input.courseId;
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

  async get(input: { userId: string; certificateCode: string }): Promise<Buffer | null> {
    const absolutePath = path.join(this.baseDir, input.userId, `${input.certificateCode}.pdf`);
    try {
      return await readFile(absolutePath);
    } catch (error) {
      if (isNotFoundError(error)) return null;
      throw error;
    }
  }
}

export type S3CertificateStorageOptions = {
  client: S3Client;
  bucket: string;
  /** CDN / public base for pdf_url (no trailing slash). */
  publicBaseUrl?: string;
  /** Optional key prefix, e.g. `certs`. */
  keyPrefix?: string;
};

/**
 * S3 / MinIO-compatible certificate PDF storage (S9-08).
 */
export class S3CertificateStorage implements CertificateStorage {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl?: string;
  private readonly keyPrefix: string;

  constructor(options: S3CertificateStorageOptions) {
    this.client = options.client;
    this.bucket = options.bucket;
    this.publicBaseUrl = options.publicBaseUrl?.replace(/\/$/, "") || undefined;
    this.keyPrefix = (options.keyPrefix ?? "").replace(/^\/+|\/+$/g, "");
  }

  objectKey(userId: string, certificateCode: string): string {
    const leaf = `${userId}/${certificateCode}.pdf`;
    return this.keyPrefix ? `${this.keyPrefix}/${leaf}` : leaf;
  }

  async put(input: {
    certificateCode: string;
    userId: string;
    courseId: string;
    body: Buffer;
  }): Promise<StoredCertificate> {
    void input.courseId;
    const objectKey = this.objectKey(input.userId, input.certificateCode);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: input.body,
        ContentType: "application/pdf",
      })
    );
    return {
      url: this.publicUrl(objectKey),
      objectKey,
    };
  }

  async get(input: { userId: string; certificateCode: string }): Promise<Buffer | null> {
    const objectKey = this.objectKey(input.userId, input.certificateCode);
    try {
      const out = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
        })
      );
      if (!out.Body) return null;
      const bytes = await out.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (error) {
      if (isS3NotFound(error)) return null;
      throw error;
    }
  }

  private publicUrl(objectKey: string): string {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${objectKey}`;
    }
    return `s3://${this.bucket}/${objectKey}`;
  }
}

export type CertificateStorageEnv = {
  CERT_STORAGE?: string;
  CERT_STORAGE_DIR?: string;
  CERT_PUBLIC_BASE_URL?: string;
  CERT_S3_BUCKET?: string;
  CERT_S3_ENDPOINT?: string;
  CERT_S3_PREFIX?: string;
  CERT_S3_FORCE_PATH_STYLE?: string;
  AWS_REGION?: string;
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
};

export function createCertificateStorage(env: CertificateStorageEnv): CertificateStorage {
  const mode = (env.CERT_STORAGE ?? "local").toLowerCase();
  if (mode === "s3") {
    const bucket = env.CERT_S3_BUCKET?.trim();
    if (!bucket) {
      throw new Error("CERT_S3_BUCKET required when CERT_STORAGE=s3");
    }
    return new S3CertificateStorage({
      client: createS3ClientFromEnv(env),
      bucket,
      publicBaseUrl: env.CERT_PUBLIC_BASE_URL?.trim() || undefined,
      keyPrefix: env.CERT_S3_PREFIX?.trim() || undefined,
    });
  }
  const dir = env.CERT_STORAGE_DIR?.trim() || path.join(process.cwd(), "data", "certificates");
  return new LocalCertificateStorage(dir, env.CERT_PUBLIC_BASE_URL?.trim() || undefined);
}

export function createS3ClientFromEnv(env: CertificateStorageEnv): S3Client {
  const region = env.AWS_REGION?.trim() || "us-east-1";
  const endpoint = env.CERT_S3_ENDPOINT?.trim() || undefined;
  const forcePathStyle =
    env.CERT_S3_FORCE_PATH_STYLE === "true" ||
    env.CERT_S3_FORCE_PATH_STYLE === "1" ||
    Boolean(endpoint);

  const config: S3ClientConfig = {
    region,
    ...(endpoint ? { endpoint } : {}),
    forcePathStyle,
  };

  const accessKeyId = env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.AWS_SECRET_ACCESS_KEY?.trim();
  if (accessKeyId && secretAccessKey) {
    config.credentials = { accessKeyId, secretAccessKey };
  }

  return new S3Client(config);
}

/** Ensure bucket exists (idempotent; useful for MinIO / fresh staging). */
export async function ensureCertificateBucket(client: S3Client, bucket: string): Promise<void> {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

export type LocalCertFile = {
  userId: string;
  certificateCode: string;
  absolutePath: string;
  body: Buffer;
};

/**
 * Scan local certificate dir for `{userId}/{code}.pdf` files (migration source).
 */
export async function listLocalCertificateFiles(baseDir: string): Promise<LocalCertFile[]> {
  const results: LocalCertFile[] = [];
  let userDirs: string[];
  try {
    userDirs = await readdir(baseDir);
  } catch (error) {
    if (isNotFoundError(error)) return [];
    throw error;
  }

  for (const userId of userDirs) {
    const userPath = path.join(baseDir, userId);
    let files: string[];
    try {
      files = await readdir(userPath);
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.toLowerCase().endsWith(".pdf")) continue;
      const certificateCode = file.slice(0, -4);
      const absolutePath = path.join(userPath, file);
      const body = await readFile(absolutePath);
      results.push({ userId, certificateCode, absolutePath, body });
    }
  }
  return results;
}

/**
 * Upload local PDF files into S3 storage (does not touch DB — caller updates pdf_url).
 */
export async function migrateLocalCertificatesToS3(
  localBaseDir: string,
  s3: S3CertificateStorage
): Promise<Array<{ userId: string; certificateCode: string; url: string; objectKey: string }>> {
  const files = await listLocalCertificateFiles(localBaseDir);
  const migrated: Array<{
    userId: string;
    certificateCode: string;
    url: string;
    objectKey: string;
  }> = [];

  for (const file of files) {
    const stored = await s3.put({
      userId: file.userId,
      courseId: "migration",
      certificateCode: file.certificateCode,
      body: file.body,
    });
    migrated.push({
      userId: file.userId,
      certificateCode: file.certificateCode,
      url: stored.url,
      objectKey: stored.objectKey ?? s3.objectKey(file.userId, file.certificateCode),
    });
  }
  return migrated;
}

function pathToFileUrl(absolutePath: string): string {
  const normalized = absolutePath.replace(/\\/g, "/");
  if (/^[A-Za-z]:\//.test(normalized)) {
    return `file:///${normalized}`;
  }
  return `file://${normalized.startsWith("/") ? "" : "/"}${normalized}`;
}

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    ((error as { code: string }).code === "ENOENT" ||
      (error as { code: string }).code === "ENOTDIR")
  );
}

function isS3NotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const name = "name" in error ? String((error as { name: unknown }).name) : "";
  const code =
    "$metadata" in error &&
    typeof (error as { $metadata?: { httpStatusCode?: number } }).$metadata === "object"
      ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
      : undefined;
  return name === "NoSuchKey" || name === "NotFound" || name === "NoSuchBucket" || code === 404;
}
