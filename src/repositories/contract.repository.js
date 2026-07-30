import { prisma } from '../lib/prisma.js';

/** Acesso a dados de contratos e parcelas. */
export const contractRepository = {
  findById(companyId, id) {
    return prisma.contract.findFirst({
      where: { id, event: { companyId } },
      include: {
        installments: { orderBy: { number: 'asc' } },
        event: {
          include: {
            client: true,
            company: true,
            budget: { include: { items: true } },
          },
        },
      },
    });
  },

  setPdfUrl(id, pdfUrl) {
    return prisma.contract.update({ where: { id }, data: { pdfUrl } });
  },

  /** Parcelas que vencem até `limitDate` e ainda não tiveram cobrança enviada. */
  findPendingDueUntil(limitDate) {
    return prisma.installment.findMany({
      where: { status: 'PENDING', dueDate: { lte: limitDate } },
      include: {
        contract: {
          include: {
            event: { include: { client: true, company: true } },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });
  },

  /** Marca como OVERDUE parcelas vencidas e não pagas. */
  markOverdue(now) {
    return prisma.installment.updateMany({
      where: { status: { in: ['PENDING', 'SENT'] }, dueDate: { lt: now } },
      data: { status: 'OVERDUE' },
    });
  },

  findInstallmentById(companyId, id) {
    return prisma.installment.findFirst({
      where: { id, contract: { event: { companyId } } },
      include: { contract: { select: { id: true, eventId: true } } },
    });
  },

  updateInstallment(id, data) {
    return prisma.installment.update({ where: { id }, data });
  },
};
