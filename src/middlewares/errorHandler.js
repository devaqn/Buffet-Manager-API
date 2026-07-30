import { Prisma } from '@prisma/client';
import { HttpError } from '../lib/httpError.js';
import { logger } from '../lib/logger.js';

/**
 * Middleware global de erro (Express 5 encaminha erros de handlers async
 * automaticamente para cá).
 */
export function errorHandler(err, _req, res, _next) {
  // Erros de negócio lançados pelos services
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  // Erros conhecidos do Prisma → respostas HTTP amigáveis
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Recurso não encontrado' });
    }
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Registro duplicado (violação de unicidade)' });
    }
    if (err.code === 'P2003') {
      return res
        .status(409)
        .json({ error: 'Operação bloqueada: existem registros vinculados' });
    }
  }

  logger.error({ err }, 'erro não tratado');
  return res.status(500).json({ error: 'Erro interno do servidor' });
}
