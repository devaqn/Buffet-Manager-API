import { addDays, startOfDay } from 'date-fns';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { contractRepository } from '../repositories/contract.repository.js';
import { createPixCharge } from '../integrations/pix.js';
import { sendWhatsAppMessage } from '../integrations/whatsapp.js';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/**
 * Job diário de parcelas — é AQUI que a integração Pix + WhatsApp entra (passo 5):
 *  1. marca como OVERDUE as parcelas vencidas e não pagas;
 *  2. para cada parcela PENDING vencendo em até INSTALLMENT_ALERT_DAYS dias,
 *     gera a cobrança Pix (reaproveitando sua lógica) e envia o link/payload
 *     ao cliente via WhatsApp, movendo a parcela para SENT.
 *
 * Idempotência: só processa parcelas PENDING; após enviar vira SENT e não é
 * reprocessada, mesmo que o job rode várias vezes no dia.
 */
export async function runInstallmentCharges(now = new Date()) {
  // 1) Marcar vencidas
  const { count: markedOverdue } = await contractRepository.markOverdue(now);

  // 2) Cobrar as que vencem no horizonte
  const limitDate = addDays(startOfDay(now), env.installmentAlertDays);
  const installments = await contractRepository.findPendingDueUntil(limitDate);

  let charged = 0;
  let failures = 0;
  for (const inst of installments) {
    const event = inst.contract.event;
    const client = event.client;
    const label = inst.isDownPayment ? 'Sinal' : `Parcela ${inst.number}`;
    const description =
      `${label} — ${event.type} de ${dateFmt.format(event.date)} ` +
      `(${client.name}) • vence ${dateFmt.format(inst.dueDate)}`;

    try {
      // >>> Reaproveita sua lógica de cobrança Pix <<<
      const { pixPayload } = await createPixCharge({
        amount: inst.amount.toString(),
        description,
        payerName: client.name,
        payerPhone: client.phone,
        externalId: inst.id,
      });

      // Envia a cobrança ao cliente via WhatsApp
      const msg =
        `Olá, ${client.name}! Segue a cobrança do seu evento (${event.type}).\n` +
        `${label}: ${money.format(Number(inst.amount))} — vencimento ` +
        `${dateFmt.format(inst.dueDate)}.` +
        (pixPayload ? `\n\nPix copia e cola:\n${pixPayload}` : '');
      await sendWhatsAppMessage(client.phone, msg);

      await contractRepository.updateInstallment(inst.id, {
        status: 'SENT',
        pixPayload: pixPayload ?? null,
      });
      charged += 1;
    } catch (err) {
      failures += 1;
      logger.error({ err, installmentId: inst.id }, 'job:installmentCharges falhou numa parcela');
      // Deixa PENDING para nova tentativa no próximo ciclo
    }
  }

  const summary = { markedOverdue, charged, failures, checked: installments.length };
  logger.info(summary, 'job:installmentCharges concluído');
  return summary;
}
