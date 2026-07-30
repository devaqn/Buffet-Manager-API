import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';

const DEFAULT_JWT_SECRET = 'dev-secret-trocar-em-producao';

/**
 * Configuração centralizada — todo acesso a process.env passa por aqui,
 * com defaults sensatos para desenvolvimento.
 */
export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT ?? 3333),

  // Confia em X-Forwarded-* (necessário atrás de proxy/load balancer para
  // rate-limit por IP e detecção de HTTPS funcionarem corretamente).
  trustProxy: process.env.TRUST_PROXY === 'true',

  jwtSecret: process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',

  logLevel: process.env.LOG_LEVEL ?? (isProduction ? 'info' : 'debug'),

  // CORS — lista de origens permitidas separadas por vírgula. Vazio = bloqueia
  // toda origem cross-site (seguro por padrão; configure para o seu front-end).
  corsOrigins: (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
    max: Number(process.env.RATE_LIMIT_MAX ?? 300),
    authWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
    authMax: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 10),
  },

  // Armazenamento do PDF do contrato: 'local' (disco) ou 's3' (S3/R2/MinIO).
  storage: {
    driver: process.env.STORAGE_DRIVER ?? 'local',
    s3: {
      bucket: process.env.S3_BUCKET,
      region: process.env.S3_REGION ?? 'us-east-1',
      endpoint: process.env.S3_ENDPOINT, // usar com R2/MinIO/Backblaze
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  },

  timezone: process.env.TIMEZONE ?? 'America/Sao_Paulo',

  // Jobs
  taskAlertDays: Number(process.env.TASK_ALERT_DAYS ?? 3),
  installmentAlertDays: Number(process.env.INSTALLMENT_ALERT_DAYS ?? 3),
  cronSupplierTasks: process.env.CRON_SUPPLIER_TASKS ?? '0 8 * * *',
  cronInstallments: process.env.CRON_INSTALLMENTS ?? '30 8 * * *',

  // Regras de parcelamento
  downPaymentDueDays: Number(process.env.DOWN_PAYMENT_DUE_DAYS ?? 7),
  lastInstallmentDaysBeforeEvent: Number(
    process.env.LAST_INSTALLMENT_DAYS_BEFORE_EVENT ?? 7,
  ),
};

/**
 * Validações de "não suba isso em produção assim". Chamada uma vez no boot
 * (src/server.js) — falha rápido e alto em vez de rodar inseguro em silêncio.
 */
export function assertProductionSafety() {
  if (!env.isProduction) return [];

  const problems = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_JWT_SECRET) {
    problems.push(
      'JWT_SECRET não foi definido (ou está com o valor padrão de desenvolvimento). ' +
        'Gere um segredo forte, ex: `openssl rand -base64 48`.',
    );
  }
  if (!process.env.DATABASE_URL) {
    problems.push('DATABASE_URL não foi definida.');
  }
  if (env.corsOrigins.length === 0) {
    problems.push(
      'CORS_ORIGIN não definida — nenhuma origem cross-site poderá chamar a API. ' +
        'Se o front-end for um domínio separado, defina CORS_ORIGIN.',
    );
  }
  if (env.storage.driver === 's3') {
    const { bucket, accessKeyId, secretAccessKey } = env.storage.s3;
    if (!bucket || !accessKeyId || !secretAccessKey) {
      problems.push(
        'STORAGE_DRIVER=s3 mas S3_BUCKET/S3_ACCESS_KEY_ID/S3_SECRET_ACCESS_KEY não estão completos.',
      );
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Configuração insegura para produção:\n - ${problems.join('\n - ')}`,
    );
  }
  return problems;
}
