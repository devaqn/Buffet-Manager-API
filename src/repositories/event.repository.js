import { prisma } from '../lib/prisma.js';

/** Acesso a dados de eventos — sempre escopado por companyId. */
export const eventRepository = {
  findMany(companyId, { status, from, to } = {}) {
    return prisma.event.findMany({
      where: {
        companyId,
        ...(status ? { status } : {}),
        ...(from || to
          ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      },
      include: { client: { select: { id: true, name: true, phone: true } } },
      orderBy: { date: 'asc' },
    });
  },

  findById(companyId, id) {
    return prisma.event.findFirst({
      where: { id, companyId },
      include: {
        client: true,
        budget: { include: { items: { orderBy: { category: 'asc' } } } },
        contract: { include: { installments: { orderBy: { number: 'asc' } } } },
        tasks: { include: { supplier: true }, orderBy: { deadline: 'asc' } },
      },
    });
  },

  /** Cria o evento já com o Budget vazio (1:1), pronto para receber itens. */
  create(companyId, data) {
    return prisma.event.create({
      data: { ...data, companyId, budget: { create: {} } },
      include: { client: true, budget: true },
    });
  },

  update(companyId, id, data) {
    return prisma.event.updateMany({ where: { id, companyId }, data });
  },

  delete(companyId, id) {
    return prisma.event.deleteMany({ where: { id, companyId } });
  },
};
