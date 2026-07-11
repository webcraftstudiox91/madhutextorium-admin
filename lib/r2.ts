import { S3Client, DeleteObjectCommand, CopyObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';

export const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_ACCESS_KEY_ID!,
    secretAccessKey: process.env.CLOUDFLARE_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.CLOUDFLARE_BUCKET_NAME!;
const R2_PUBLIC = process.env.NEXT_PUBLIC_CLOUDFLARE_R2_URL!;

/** Generate a presigned PUT URL for direct browser-to-R2 upload */
export async function getUploadUrl(key: string, contentType: string) {
  const url = await getSignedUrl(
    r2,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
    { expiresIn: 300 }
  );
  return url;
}

/** Delete a file from R2 by its public URL or key */
export async function deleteFromR2(urlOrKey: string) {
  const key = urlOrKey.startsWith('http')
    ? urlOrKey.replace(`${R2_PUBLIC}/`, '')
    : urlOrKey;
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

/** Convert a relative /images/... path to full R2 public URL */
export function toR2Url(path: string) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${R2_PUBLIC}${path}`;
}

/**
 * Copy a file within the same R2 bucket (server-side, no re-upload needed).
 * Used to restore a default image back to its active path.
 */
export async function copyInR2(sourceKey: string, destKey: string) {
  await r2.send(
    new CopyObjectCommand({
      Bucket: BUCKET,
      CopySource: `${BUCKET}/${sourceKey}`,
      Key: destKey,
    })
  );
}

/**
 * Save the current active image as the permanent default
 * (copies activeKey → defaults/activeKey).
 */
export async function saveAsDefault(activeKey: string) {
  const defaultKey = `images/defaults/${activeKey.replace('images/', '')}`;
  await copyInR2(activeKey, defaultKey);
  return defaultKey;
}
