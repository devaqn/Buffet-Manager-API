import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/** Limite geral, aplicado a toda a API. */
export const generalLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

/**
 * Limite mais restrito para login/registro — mitiga força bruta de senha.
 * Ajuste AUTH_RATE_LIMIT_MAX conforme o volume real de usuários legítimos.
 */
export const authLimiter = rateLimit({
  windowMs: env.rateLimit.authWindowMs,
  limit: env.rateLimit.authMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas — tente novamente mais tarde' },
});
