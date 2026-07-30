import { prisma } from '../lib/prisma.js';

/** Acesso a dados de clientes — sempre escopado por companyId. */
export const clientRepository = {
  findMany(companyId) {
    return prisma.client.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  },

  findById(companyId, id) {
    return prisma.client.findFirst({
      where: { id, companyId },
      include: { events: { orderBy: { date: 'asc' } } },
    });
  },

  create(companyId, data) {
    return prisma.client.create({ data: { ...data, companyId } });
  },

  /** updateMany + where companyId garante que não se edita cliente de outra empresa. */
  update(companyId, id, data) {
    return prisma.client.updateMany({ where: { id, companyId }, data });
  },

  delete(companyId, id) {
    return prisma.client.deleteMany({ where: { id, companyId } });
  },
};
