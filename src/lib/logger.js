import pino from 'pino';
import { env } from '../config/env.js';

/**
 * Logger estruturado (JSON) — substitui console.log/error na aplicação.
 * Em produção, redirecione stdout para seu coletor de logs (Datadog, CloudWatch,
 * Loki, etc). Para logs coloridos em desenvolvimento local, instale `pino-pretty`
 * e rode `npm run dev | npx pino-pretty`.
 */
export const logger = pino({
  level: env.logLevel,
  redact: ['req.headers.authorization'],
});
