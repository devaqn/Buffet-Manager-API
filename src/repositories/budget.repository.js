import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

/** Acesso a dados de orçamentos e seus itens. */
export const budgetRepository = {
  /** Busca o orçamento de um evento, validando o tenant via relação. */
  findByEventId(companyId, eventId) {
    return prisma.budget.findFirst({
      where: { eventId, event: { companyId } },
      include: {
        items: { orderBy: [{ category: 'asc' }, { createdAt: 'asc' }] },
        event: { select: { id: true, status: true, date: true } },
      },
    });
  },

  /** Busca um item garantindo que pertence à empresa (via budget → event). */
  findItemById(companyId, itemId) {
    return prisma.budgetItem.findFirst({
      where: { id: itemId, budget: { event: { companyId } } },
      include: { budget: { include: { event: { select: { id: true, status: true } } } } },
    });
  },

  createItem(budgetId, data) {
    return prisma.budgetItem.create({ data: { ...data, budgetId } });
  },

  updateItem(itemId, data) {
    return prisma.budgetItem.update({ where: { id: itemId }, data });
  },

  deleteItem(itemId) {
    return prisma.budgetItem.delete({ where: { id: itemId } });
  },

  /** Recalcula e persiste o total materializado do orçamento. */
  async recalculateTotal(budgetId) {
    const items = await prisma.budgetItem.findMany({ where: { budgetId } });
    const total = items.reduce(
      (sum, item) => sum.plus(item.unitPrice.mul(item.quantity)),
      new Prisma.Decimal(0),
    );
    return prisma.budget.update({
      where: { id: budgetId },
      data: { totalValue: total },
      include: { items: true },
    });
  },
};
