import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { env } from '../../config/env.js';

/**
 * Driver S3 — compatível com AWS S3, Cloudflare R2, Backblaze B2 e MinIO
 * (defina S3_ENDPOINT + S3_FORCE_PATH_STYLE=true para os três últimos).
 *
 * ATENÇÃO: este driver não foi validado contra um bucket real neste ambiente
 * (sem credenciais disponíveis) — a implementação segue a API oficial do
 * AWS SDK v3, mas faça um teste de upload/download manual antes de confiar
 * nele em produção. Veja o README, seção "Armazenamento do contrato em PDF".
 */
let clientInstance = null;

function getClient() {
  if (!clientInstance) {
    const { region, endpoint, forcePathStyle, accessKeyId, secretAccessKey } = env.storage.s3;
    clientInstance = new S3Client({
      region,
      endpoint: endpoint || undefined,
      forcePathStyle,
      credentials: accessKeyId ? { accessKeyId, secretAccessKey } : undefined,
    });
  }
  return clientInstance;
}

export const s3Storage = {
  async save(key, buffer) {
    await getClient().send(
      new PutObjectCommand({
        Bucket: env.storage.s3.bucket,
        Key: key,
        Body: buffer,
        ContentType: 'application/pdf',
      }),
    );
    return key;
  },

  async read(key) {
    const res = await getClient().send(
      new GetObjectCommand({ Bucket: env.storage.s3.bucket, Key: key }),
    );
    return Buffer.from(await res.Body.transformToByteArray());
  },

  async exists(key) {
    try {
      await getClient().send(new HeadObjectCommand({ Bucket: env.storage.s3.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  },

  async remove(key) {
    await getClient().send(new DeleteObjectCommand({ Bucket: env.storage.s3.bucket, Key: key }));
  },
};
