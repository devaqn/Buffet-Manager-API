import { addDays } from 'date-fns';
import { prisma } from '../lib/prisma.js';

/**
 * Consolida os indicadores do dashboard em uma única chamada:
 *  - próximos eventos (não finalizados/cancelados)
 *  - parcelas vencendo em breve (não pagas)
 *  - tarefas de fornecedor em atraso ou vencendo em breve
 */
export const dashboardService = {
  async summary(companyId, { horizonDays = 30 } = {}) {
    const now = new Date();
    const horizon = addDays(now, horizonDays);

    const [upcomingEvents, dueInstallments, lateTasks, statusCounts] = await Promise.all([
      // Próximos eventos ainda ativos
      prisma.event.findMany({
        where: {
          companyId,
          date: { gte: now, lte: horizon },
          status: { notIn: ['COMPLETED', 'CANCELLED'] },
        },
        include: { client: { select: { name: true, phone: true } } },
        orderBy: { date: 'asc' },
      }),

      // Parcelas vencendo (ou já vencidas e não pagas) no horizonte
      prisma.installment.findMany({
        where: {
          status: { in: ['PENDING', 'SENT', 'OVERDUE'] },
          dueDate: { lte: horizon },
          contract: { event: { companyId } },
        },
        include: {
          contract: {
            select: {
              event: {
                select: { id: true, type: true, date: true, client: { select: { name: true } } },
              },
            },
          },
        },
        orderBy: { dueDate: 'asc' },
      }),

      // Tarefas de fornecedor atrasadas ou vencendo em breve
      prisma.supplierTask.findMany({
        where: {
          event: { companyId },
          status: { in: ['PENDING', 'CONFIRMED', 'LATE'] },
          deadline: { lte: horizon },
        },
        include: {
          supplier: { select: { name: true, phone: true, category: true } },
          event: { select: { id: true, type: true, date: true } },
        },
        orderBy: { deadline: 'asc' },
      }),

      // Contagem de eventos por status (visão geral do funil)
      prisma.event.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
    ]);

    return {
      generatedAt: now,
      horizonDays,
      eventsByStatus: Object.fromEntries(
        statusCounts.map((s) => [s.status, s._count._all]),
      ),
      upcomingEvents,
      dueInstallments: dueInstallments.map((inst) => ({
        id: inst.id,
        amount: inst.amount,
        dueDate: inst.dueDate,
        status: inst.status,
        isDownPayment: inst.isDownPayment,
        event: inst.contract.event,
      })),
      supplierTasks: lateTasks.map((task) => ({
        id: task.id,
        description: task.description,
        deadline: task.deadline,
        status: task.status,
        overdue: task.deadline < now && task.status !== 'DONE',
        supplier: task.supplier,
        event: task.event,
      })),
    };
  },
};
