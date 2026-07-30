import { addDays, startOfDay } from 'date-fns';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { supplierTaskRepository } from '../repositories/supplierTask.repository.js';
import { sendWhatsAppMessage } from '../integrations/whatsapp.js';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/**
 * Job diário de tarefas de fornecedor:
 *  1. marca como LATE as tarefas com prazo estourado ainda não concluídas;
 *  2. alerta (fornecedor + dono) sobre tarefas PENDING vencendo em até
 *     TASK_ALERT_DAYS dias, no máximo um alerta por dia por tarefa.
 *
 * Exportado como função pura de "runner" para poder ser chamado tanto pelo
 * cron quanto manualmente (testes / rota administrativa futura).
 */
export async function runSupplierTaskAlerts(now = new Date()) {
  // 1) Marcar atrasadas
  const { count: markedLate } = await supplierTaskRepository.markLate(now);

  // 2) Buscar as que vencem no horizonte e ainda não foram alertadas hoje
  const limitDate = addDays(startOfDay(now), env.taskAlertDays);
  const alertedBefore = startOfDay(now); // "não alertada desde o início de hoje"
  const tasks = await supplierTaskRepository.findPendingDueUntil(limitDate, alertedBefore);

  let alertsSent = 0;
  for (const task of tasks) {
    const { supplier, event } = task;
    const owner = event.company;
    const prazo = dateFmt.format(task.deadline);
    const evento = `${event.type} (${dateFmt.format(event.date)})${
      event.client ? ` — cliente ${event.client.name}` : ''
    }`;

    // Alerta para o fornecedor
    await sendWhatsAppMessage(
      supplier.phone,
      `Olá, ${supplier.name}! Lembrete: a tarefa "${task.description}" para o evento ` +
        `${evento} tem prazo em ${prazo}. Pode confirmar o andamento?`,
    );

    // Alerta para o dono do buffet (se houver telefone cadastrado)
    if (owner?.phone) {
      await sendWhatsAppMessage(
        owner.phone,
        `Cronograma: a tarefa "${task.description}" com o fornecedor ${supplier.name} ` +
          `(${supplier.category}) vence em ${prazo} — evento ${evento}. Status atual: PENDING.`,
      );
    }

    await supplierTaskRepository.update(task.id, { lastAlertAt: now });
    alertsSent += 1;
  }

  const summary = { markedLate, alertsSent, checked: tasks.length };
  logger.info(summary, 'job:supplierTaskAlerts concluído');
  return summary;
}
