import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import pinoHttp from 'pino-http';
import { router } from './routes/index.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { generalLimiter } from './middlewares/rateLimit.js';
import { logger } from './lib/logger.js';
import { env } from './config/env.js';

/**
 * Origem cross-site permitida. Sem CORS_ORIGIN configurada, bloqueia toda
 * requisição de browser vinda de outra origem (seguro por padrão) — chamadas
 * server-to-server (sem header Origin) continuam funcionando normalmente.
 */
const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
};

/** Monta a aplicação Express (sem escutar porta — facilita testes). */
export function createApp() {
  const app = express();

  // Atrás de proxy/load balancer (Nginx, ALB, etc) — necessário para
  // rate-limit por IP e detecção de HTTPS funcionarem corretamente.
  app.set('trust proxy', env.trustProxy ? 1 : false);

  app.use(helmet());
  app.use(compression());
  app.use(cors(corsOptions));
  app.use(pinoHttp({ logger }));
  app.use(express.json({ limit: '1mb' }));
  app.use(generalLimiter);

  app.use(router);

  // 404 para rotas não mapeadas
  app.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

  // Handler de erro por último
  app.use(errorHandler);

  return app;
}
