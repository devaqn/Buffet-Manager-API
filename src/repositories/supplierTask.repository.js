import { prisma } from '../lib/prisma.js';

/** Acesso a dados de tarefas de fornecedor. */
export const supplierTaskRepository = {
  findByEvent(companyId, eventId) {
    return prisma.supplierTask.findMany({
      where: { eventId, event: { companyId } },
      include: { supplier: true },
      orderBy: { deadline: 'asc' },
    });
  },

  findById(companyId, id) {
    return prisma.supplierTask.findFirst({
      where: { id, event: { companyId } },
      include: { supplier: true, event: { select: { id: true, type: true, date: true } } },
    });
  },

  create(data) {
    return prisma.supplierTask.create({ data, include: { supplier: true } });
  },

  update(id, data) {
    return prisma.supplierTask.update({
      where: { id },
      data,
      include: { supplier: true },
    });
  },

  delete(id) {
    return prisma.supplierTask.delete({ where: { id } });
  },

  /**
   * Tarefas PENDING que vencem até `limitDate` e ainda não foram alertadas
   * hoje — usadas pelo job diário de alerta.
   */
  findPendingDueUntil(limitDate, alertedBefore) {
    return prisma.supplierTask.findMany({
      where: {
        status: 'PENDING',
        deadline: { lte: limitDate },
        OR: [{ lastAlertAt: null }, { lastAlertAt: { lt: alertedBefore } }],
      },
      include: {
        supplier: true,
        event: { include: { company: true, client: { select: { name: true } } } },
      },
    });
  },

  /** Marca como LATE tarefas com prazo estourado que não foram concluídas. */
  markLate(now) {
    return prisma.supplierTask.updateMany({
      where: { status: { in: ['PENDING', 'CONFIRMED'] }, deadline: { lt: now } },
      data: { status: 'LATE' },
    });
  },
};
