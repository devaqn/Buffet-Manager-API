import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { badRequest, conflict, unauthorized, requireFields } from '../lib/httpError.js';

/**
 * Gera o JWT com o par (usuário, empresa) que escopa todas as requisições.
 * O `jti` (id único do token) permite revogar sessões individuais no logout,
 * mesmo com um token de longa duração — ver authMiddleware e authService.logout.
 */
function signToken(user) {
  return jwt.sign({ companyId: user.companyId }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn,
    jwtid: randomUUID(),
  });
}

export const authService = {
  /**
   * Registro inicial: cria a empresa (buffet) e o primeiro usuário em uma
   * única transação.
   */
  async register(body) {
    requireFields(body, ['companyName', 'name', 'email', 'password']);
    if (body.password.length < 6) {
      throw badRequest('A senha deve ter pelo menos 6 caracteres');
    }

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) throw conflict('E-mail já cadastrado');

    const passwordHash = await bcrypt.hash(body.password, 10);

    const company = await prisma.company.create({
      data: {
        name: body.companyName,
        document: body.companyDocument ?? null,
        address: body.companyAddress ?? null,
        phone: body.companyPhone ?? null,
        users: {
          create: { name: body.name, email: body.email, passwordHash },
        },
      },
      include: { users: true },
    });

    const user = company.users[0];
    return {
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email },
      company: { id: company.id, name: company.name },
    };
  },

  async login(body) {
    requireFields(body, ['email', 'password']);

    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw unauthorized('E-mail ou senha inválidos');
    }

    return {
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email },
    };
  },

  /**
   * Revoga o token atual (logout). Guarda apenas o `jti` e a expiração
   * original — o registro pode ser removido do banco assim que expirar
   * (limpeza feita pelo job diário, ver src/jobs/index.js).
   */
  async logout(auth) {
    if (!auth?.jti || !auth?.exp) {
      throw badRequest('Token sem identificador — faça login novamente');
    }
    try {
      await prisma.revokedToken.create({
        data: { jti: auth.jti, expiresAt: new Date(auth.exp * 1000) },
      });
    } catch (err) {
      if (err.code !== 'P2002') throw err; // já revogado — chamada duplicada, ignora
    }
  },
};
