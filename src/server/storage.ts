import "server-only";
import { AwsClient } from "aws4fetch";

// Cloudflare R2 via its S3 API. aws4fetch signs requests without pulling in the AWS SDK.

function config() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_URL) return null;
  return {
    client: new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" }),
    objectUrl: (key: string) => `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}/${key}`,
    publicBase: R2_PUBLIC_URL.replace(/\/+$/, ""),
  };
}

export const storageConfigured = () => config() !== null;

function requireConfig() {
  const c = config();
  if (!c) throw new Error("R2 storage is not configured (R2_* env vars)");
  return c;
}

export const publicUrl = (key: string) => `${requireConfig().publicBase}/${key}`;
export const publicHost = () => {
  const c = config();
  return c ? new URL(c.publicBase).host : null;
};

/**
 * Presigned PUT for a browser upload, valid 5 minutes. Content-Type and Content-Length are signed,
 * so the upload must match the type and exact size the server validated.
 */
export async function presignUpload(key: string, contentType: string, size: number): Promise<string> {
  const { client, objectUrl } = requireConfig();
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", "300");
  const signed = await client.sign(url.toString(), {
    method: "PUT",
    headers: { "content-type": contentType, "content-length": String(size) },
    aws: { signQuery: true, allHeaders: true },
  });
  return signed.url;
}

export async function putObject(key: string, body: Uint8Array, contentType: string, contentDisposition?: string) {
  const { client, objectUrl } = requireConfig();
  const res = await client.fetch(objectUrl(key), {
    method: "PUT",
    body: body as BodyInit,
    headers: { "content-type": contentType, ...(contentDisposition && { "content-disposition": contentDisposition }) },
  });
  if (!res.ok) throw new Error(`R2 upload failed: ${res.status} ${await res.text()}`);
}
