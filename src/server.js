import { createApp } from './app.js';
import { env } from './config/env.js';
import { startJobs } from './jobs/index.js';
import { prisma } from './lib/prisma.js';
import { closePdfBrowser } from './services/pdf/pdfGenerator.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`[server] rodando em http://localhost:${env.port}`);
  startJobs();
});

/** Shutdown gracioso: encerra HTTP, browser do Puppeteer e conexão do Prisma. */
async function shutdown(signal) {
  console.log(`\n[server] recebido ${signal}, encerrando...`);
  server.close();
  await closePdfBrowser().catch(() => {});
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
