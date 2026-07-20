/**
 * Download media bytes from a direct URL (Wasender inbound media, S10-02).
 */

export type UrlMediaDownloadResult = {
  body: Buffer;
  mimeType: string;
  byteSize: number;
};

export type DownloadUrlMediaOptions = {
  url: string;
  /** Optional session API key if the CDN requires auth. */
  authorization?: string;
  fetchImpl?: typeof fetch;
};

export async function downloadUrlMedia(
  options: DownloadUrlMediaOptions
): Promise<UrlMediaDownloadResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = {};
  if (options.authorization) {
    headers.Authorization = options.authorization.startsWith("Bearer ")
      ? options.authorization
      : `Bearer ${options.authorization}`;
  }

  const res = await fetchImpl(options.url, { headers });
  if (!res.ok) {
    throw new Error(`URL media download failed (${res.status})`);
  }

  const body = Buffer.from(await res.arrayBuffer());
  const mimeType =
    res.headers.get("content-type")?.split(";")[0]?.trim() ?? "application/octet-stream";

  return { body, mimeType, byteSize: body.byteLength };
}
