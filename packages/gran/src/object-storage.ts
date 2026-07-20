/**
 * Generic object storage for inbound media (S10-02).
 * Reuses S9-08 S3 client helpers; separate bucket/prefix from certificates.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  createS3ClientFromEnv,
  type CertificateStorageEnv,
  ensureCertificateBucket,
} from "./certificate-storage.js";

export type StoredObject = {
  url: string;
  absolutePath?: string;
  objectKey?: string;
};

export interface ObjectStorage {
  put(input: {
    userKey: string;
    objectKey: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredObject>;

  get(input: { objectKey: string; userKey?: string }): Promise<Buffer | null>;
}

/**
 * Local filesystem: `{baseDir}/{userKey}/{objectKey}`.
 */
export class LocalObjectStorage implements ObjectStorage {
  constructor(
    private readonly baseDir: string,
    private readonly publicBaseUrl?: string
  ) {}

  async put(input: {
    userKey: string;
    objectKey: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredObject> {
    void input.contentType;
    const absolutePath = path.join(this.baseDir, input.userKey, input.objectKey);
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, input.body);

    if (this.publicBaseUrl) {
      const base = this.publicBaseUrl.replace(/\/$/, "");
      return {
        url: `${base}/${input.userKey}/${input.objectKey}`,
        absolutePath,
      };
    }

    return { url: pathToFileUrl(absolutePath), absolutePath };
  }

  async get(input: { objectKey: string; userKey?: string }): Promise<Buffer | null> {
    const absolutePath = input.userKey
      ? path.join(this.baseDir, input.userKey, input.objectKey)
      : path.join(this.baseDir, input.objectKey);
    try {
      return await readFile(absolutePath);
    } catch (error) {
      if (isNotFoundError(error)) return null;
      throw error;
    }
  }
}

export type S3ObjectStorageOptions = {
  client: S3Client;
  bucket: string;
  publicBaseUrl?: string;
  keyPrefix?: string;
};

export class S3ObjectStorage implements ObjectStorage {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl?: string;
  private readonly keyPrefix: string;

  constructor(options: S3ObjectStorageOptions) {
    this.client = options.client;
    this.bucket = options.bucket;
    this.publicBaseUrl = options.publicBaseUrl?.replace(/\/$/, "") || undefined;
    this.keyPrefix = (options.keyPrefix ?? "").replace(/^\/+|\/+$/g, "");
  }

  fullKey(userKey: string, objectKey: string): string {
    const leaf = `${userKey}/${objectKey}`;
    return this.keyPrefix ? `${this.keyPrefix}/${leaf}` : leaf;
  }

  async put(input: {
    userKey: string;
    objectKey: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredObject> {
    const key = this.fullKey(input.userKey, input.objectKey);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: input.body,
        ContentType: input.contentType,
      })
    );
    return { url: this.publicUrl(key), objectKey: key };
  }

  async get(input: { objectKey: string; userKey?: string }): Promise<Buffer | null> {
    const key =
      input.userKey !== undefined ? this.fullKey(input.userKey, input.objectKey) : input.objectKey;
    try {
      const out = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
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

export type MediaStorageEnv = {
  MEDIA_STORAGE?: string;
  MEDIA_STORAGE_DIR?: string;
  MEDIA_PUBLIC_BASE_URL?: string;
  MEDIA_S3_BUCKET?: string;
  MEDIA_S3_ENDPOINT?: string;
  MEDIA_S3_PREFIX?: string;
  MEDIA_S3_FORCE_PATH_STYLE?: string;
  /** Fall back to certificate S3 endpoint when media endpoint unset. */
  CERT_S3_ENDPOINT?: string;
  CERT_S3_FORCE_PATH_STYLE?: string;
  AWS_REGION?: string;
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
};

export function createMediaStorage(env: MediaStorageEnv): ObjectStorage {
  const mode = (env.MEDIA_STORAGE ?? "local").toLowerCase();
  if (mode === "s3") {
    const bucket = env.MEDIA_S3_BUCKET?.trim();
    if (!bucket) {
      throw new Error("MEDIA_S3_BUCKET required when MEDIA_STORAGE=s3");
    }
    const s3Env: CertificateStorageEnv = {
      CERT_S3_ENDPOINT: env.MEDIA_S3_ENDPOINT?.trim() || env.CERT_S3_ENDPOINT,
      CERT_S3_FORCE_PATH_STYLE: env.MEDIA_S3_FORCE_PATH_STYLE ?? env.CERT_S3_FORCE_PATH_STYLE,
      AWS_REGION: env.AWS_REGION,
      AWS_ACCESS_KEY_ID: env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: env.AWS_SECRET_ACCESS_KEY,
    };
    return new S3ObjectStorage({
      client: createS3ClientFromEnv(s3Env),
      bucket,
      publicBaseUrl: env.MEDIA_PUBLIC_BASE_URL?.trim() || undefined,
      keyPrefix: env.MEDIA_S3_PREFIX?.trim() || "media",
    });
  }
  const dir = env.MEDIA_STORAGE_DIR?.trim() || path.join(process.cwd(), "data", "media");
  return new LocalObjectStorage(dir, env.MEDIA_PUBLIC_BASE_URL?.trim() || undefined);
}

export { ensureCertificateBucket as ensureMediaBucket };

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
  return name === "NoSuchKey" || name === "NotFound";
}
