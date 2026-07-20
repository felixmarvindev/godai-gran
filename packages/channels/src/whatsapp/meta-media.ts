/**
 * Meta Cloud API media download (S10-02).
 * 1) GET /{media-id} → temporary URL
 * 2) GET URL with Bearer token → bytes
 * @see https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media/
 */

export type MetaMediaDownloadResult = {
  body: Buffer;
  mimeType: string;
  byteSize: number;
};

export type DownloadMetaMediaOptions = {
  mediaId: string;
  accessToken: string;
  graphApiVersion?: string;
  fetchImpl?: typeof fetch;
};

export async function downloadMetaMedia(
  options: DownloadMetaMediaOptions
): Promise<MetaMediaDownloadResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const version = options.graphApiVersion ?? "v21.0";
  const auth = { Authorization: `Bearer ${options.accessToken}` };

  const metaRes = await fetchImpl(`https://graph.facebook.com/${version}/${options.mediaId}`, {
    headers: auth,
  });
  if (!metaRes.ok) {
    const detail = await metaRes.text().catch(() => "");
    throw new Error(`Meta media resolve failed (${metaRes.status}): ${detail.slice(0, 200)}`);
  }

  const metaJson = (await metaRes.json()) as {
    url?: string;
    mime_type?: string;
    file_size?: number;
  };
  if (!metaJson.url) {
    throw new Error("Meta media resolve response missing url");
  }

  const fileRes = await fetchImpl(metaJson.url, { headers: auth });
  if (!fileRes.ok) {
    throw new Error(`Meta media download failed (${fileRes.status})`);
  }

  const body = Buffer.from(await fileRes.arrayBuffer());
  const mimeType =
    metaJson.mime_type ??
    fileRes.headers.get("content-type")?.split(";")[0]?.trim() ??
    "application/octet-stream";

  return {
    body,
    mimeType,
    byteSize: typeof metaJson.file_size === "number" ? metaJson.file_size : body.byteLength,
  };
}
