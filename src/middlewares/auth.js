import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { unauthorized } from '../lib/httpError.js';

/**
 * Middleware de autenticação JWT.
 * Espera header "Authorization: Bearer <token>" e injeta em req.auth:
 *   { userId, companyId } — o companyId escopa TODAS as queries (multi-tenant).
 */
export function authMiddleware(req, _res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw unauthorized('Token não informado');
  }

  try {
    const payload = jwt.verify(header.slice('Bearer '.length), env.jwtSecret);
    req.auth = { userId: payload.sub, companyId: payload.companyId };
    next();
  } catch {
    throw unauthorized('Token inválido ou expirado');
  }
}
