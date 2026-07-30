import { createApp } from './app.js';
import { env, assertProductionSafety } from './config/env.js';
import { logger } from './lib/logger.js';
import { startJobs } from './jobs/index.js';
import { prisma } from './lib/prisma.js';
import { closePdfBrowser } from './services/pdf/pdfGenerator.js';

// Falha rápido (antes de abrir a porta) se a configuração for insegura para
// produção — ex: JWT_SECRET padrão, DATABASE_URL ausente. Ver src/config/env.js.
assertProductionSafety();

const app = createApp();

const server = app.listen(env.port, () => {
  logger.info({ port: env.port, nodeEnv: env.nodeEnv }, 'servidor no ar');
  startJobs();
});

/** Shutdown gracioso: encerra HTTP, browser do Puppeteer e conexão do Prisma. */
async function shutdown(signal) {
  logger.info({ signal }, 'encerrando servidor');
  server.close();
  await closePdfBrowser().catch(() => {});
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Rede de segurança: loga e encerra em vez de deixar o processo travado num
// estado inconsistente (o orquestrador/PM2/systemd deve reiniciar o processo).
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'unhandledRejection — encerrando processo');
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'uncaughtException — encerrando processo');
  process.exit(1);
});
