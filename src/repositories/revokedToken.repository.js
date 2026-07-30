import { prisma } from '../lib/prisma.js';

export const revokedTokenRepository = {
  /** Remove entradas cujo token já expiraria de qualquer forma. */
  cleanupExpired(now = new Date()) {
    return prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: now } } });
  },
};
