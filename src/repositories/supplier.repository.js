import { prisma } from '../lib/prisma.js';

/** Acesso a dados de fornecedores — sempre escopado por companyId. */
export const supplierRepository = {
  findMany(companyId, { category, skip, take } = {}) {
    return prisma.supplier.findMany({
      where: { companyId, ...(category ? { category } : {}) },
      orderBy: { name: 'asc' },
      skip,
      take,
    });
  },

  count(companyId, { category } = {}) {
    return prisma.supplier.count({ where: { companyId, ...(category ? { category } : {}) } });
  },

  findById(companyId, id) {
    return prisma.supplier.findFirst({
      where: { id, companyId },
      include: {
        tasks: {
          include: { event: { select: { id: true, type: true, date: true } } },
          orderBy: { deadline: 'asc' },
        },
      },
    });
  },

  create(companyId, data) {
    return prisma.supplier.create({ data: { ...data, companyId } });
  },

  update(companyId, id, data) {
    return prisma.supplier.updateMany({ where: { id, companyId }, data });
  },

  delete(companyId, id) {
    return prisma.supplier.deleteMany({ where: { id, companyId } });
  },
};
