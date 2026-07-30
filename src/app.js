import express from 'express';
import { router } from './routes/index.js';
import { errorHandler } from './middlewares/errorHandler.js';

/** Monta a aplicação Express (sem escutar porta — facilita testes). */
export function createApp() {
  const app = express();

  app.use(express.json());

  app.use(router);

  // 404 para rotas não mapeadas
  app.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

  // Handler de erro por último
  app.use(errorHandler);

  return app;
}
