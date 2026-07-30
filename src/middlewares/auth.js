import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { unauthorized } from '../lib/httpError.js';

/**
 * Middleware de autenticação JWT.
 * Espera header "Authorization: Bearer <token>" e injeta em req.auth:
 *   { userId, companyId, jti, exp } — companyId escopa TODAS as queries
 *   (multi-tenant); jti/exp são usados pelo logout (ver authService.logout).
 *
 * Async por checar a lista de revogação a cada requisição (1 SELECT por PK,
 * indexado) — para o volume de um sistema de buffet isso é desprezível; se o
 * tráfego crescer muito, mova essa checagem para um cache (ex: Redis).
 */
export async function authMiddleware(req, _res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw unauthorized('Token não informado');
  }

  let payload;
  try {
    payload = jwt.verify(header.slice('Bearer '.length), env.jwtSecret);
  } catch {
    throw unauthorized('Token inválido ou expirado');
  }

  if (payload.jti) {
    const revoked = await prisma.revokedToken.findUnique({ where: { jti: payload.jti } });
    if (revoked) throw unauthorized('Sessão encerrada — faça login novamente');
  }

  req.auth = {
    userId: payload.sub,
    companyId: payload.companyId,
    jti: payload.jti,
    exp: payload.exp,
  };
  next();
}
