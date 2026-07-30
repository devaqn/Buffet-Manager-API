import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { storage } from '../lib/storage/index.js';
import { badRequest, notFound, requireFields } from '../lib/httpError.js';
import { budgetRepository } from '../repositories/budget.repository.js';
import { contractRepository } from '../repositories/contract.repository.js';
import { buildInstallmentPlan } from './installmentPlan.js';
import { renderContractHtml } from './pdf/contractTemplate.js';
import { htmlToPdfBuffer } from './pdf/pdfGenerator.js';

/**
 * Gera o PDF do contrato, grava via o driver de storage ativo (local ou s3 —
 * ver src/lib/storage/index.js) e atualiza pdfUrl (a *chave* do arquivo, não
 * necessariamente um caminho de disco) + status do evento.
 * Lança em caso de falha (o chamador decide o que fazer).
 */
async function generatePdf(companyId, contractId) {
  const contract = await contractRepository.findById(companyId, contractId);
  if (!contract) throw notFound('Contrato não encontrado');

  const html = renderContractHtml({
    company: contract.event.company,
    client: contract.event.client,
    event: contract.event,
    budget: contract.event.budget,
    contract,
    installments: contract.installments,
  });

  const buffer = await htmlToPdfBuffer(html);
  const key = `contracts/${contract.id}.pdf`;
  await storage.save(key, buffer);

  await contractRepository.setPdfUrl(contract.id, key);
  // Com o PDF em mãos o evento passa a CONTRACTED
  await prisma.event.update({
    where: { id: contract.eventId },
    data: { status: 'CONTRACTED' },
  });

  return key;
}

export const contractService = {
  /**
   * Aprovação do orçamento — o passo central do fluxo:
   *  1. valida estado (evento em BUDGETING, orçamento com itens, data futura)
   *  2. em UMA transação: recalcula o total, marca orçamento como aprovado,
   *     cria o contrato + parcelas e move o evento para APPROVED
   *  3. fora da transação, gera o PDF (síncrono). Se o PDF falhar, o contrato
   *     e as parcelas já estão persistidos — o evento fica em APPROVED e o
   *     PDF pode ser regerado via POST /contracts/:id/regenerate-pdf.
   */
  async approveBudget(companyId, eventId, body) {
    requireFields(body, ['downPaymentPercent', 'installmentCount']);

    const budget = await budgetRepository.findByEventId(companyId, eventId);
    if (!budget) throw notFound('Orçamento não encontrado para este evento');
    if (budget.event.status !== 'BUDGETING') {
      throw badRequest('Este evento não está em fase de orçamento');
    }
    if (budget.items.length === 0) {
      throw badRequest('Adicione pelo menos um item ao orçamento antes de aprovar');
    }
    if (new Date(budget.event.date) <= new Date()) {
      throw badRequest('A data do evento já passou — atualize a data antes de aprovar');
    }

    const contract = await prisma.$transaction(async (tx) => {
      // Recalcula o total DENTRO da transação para não aprovar valor desatualizado
      const items = await tx.budgetItem.findMany({ where: { budgetId: budget.id } });
      const totalValue = items.reduce(
        (sum, item) => sum.plus(item.unitPrice.mul(item.quantity)),
        new Prisma.Decimal(0),
      );

      const plan = buildInstallmentPlan({
        totalValue,
        downPaymentPercent: body.downPaymentPercent,
        installmentCount: body.installmentCount,
        eventDate: budget.event.date,
        downPaymentDueDays: env.downPaymentDueDays,
        lastInstallmentDaysBeforeEvent: env.lastInstallmentDaysBeforeEvent,
      });

      await tx.budget.update({
        where: { id: budget.id },
        data: { totalValue, approvedAt: new Date() },
      });

      await tx.event.update({
        where: { id: eventId },
        data: { status: 'APPROVED' },
      });

      return tx.contract.create({
        data: {
          eventId,
          totalValue,
          downPaymentPercent: body.downPaymentPercent,
          installments: {
            create: plan.map((p) => ({
              number: p.number,
              isDownPayment: p.isDownPayment,
              amount: p.amount,
              dueDate: p.dueDate,
            })),
          },
        },
        include: { installments: { orderBy: { number: 'asc' } } },
      });
    });

    // Geração do PDF fora da transação (decisão: síncrona, sem fila).
    // Falha aqui NÃO desfaz contrato/parcelas — apenas deixa o PDF pendente.
    let pdfPending = false;
    try {
      await generatePdf(companyId, contract.id);
    } catch (err) {
      pdfPending = true;
      logger.error({ err, contractId: contract.id }, 'falha ao gerar PDF do contrato');
    }

    const fresh = await contractRepository.findById(companyId, contract.id);
    return { contract: fresh, pdfPending };
  },

  async get(companyId, id) {
    const contract = await contractRepository.findById(companyId, id);
    if (!contract) throw notFound('Contrato não encontrado');
    return contract;
  },

  /** Regera o PDF (usado quando a geração falhou na aprovação). */
  async regeneratePdf(companyId, id) {
    const key = await generatePdf(companyId, id);
    return { pdfUrl: key };
  },

  /** Chave do PDF no storage — valida tenant e existência. */
  async getPdfKey(companyId, id) {
    const contract = await contractRepository.findById(companyId, id);
    if (!contract) throw notFound('Contrato não encontrado');
    if (!contract.pdfUrl) {
      throw notFound('PDF ainda não gerado — use POST /contracts/:id/regenerate-pdf');
    }
    return contract.pdfUrl;
  },

  /** Baixa manual de parcela (ex: pagamento confirmado fora do fluxo Pix). */
  async markInstallmentPaid(companyId, installmentId) {
    const installment = await contractRepository.findInstallmentById(companyId, installmentId);
    if (!installment) throw notFound('Parcela não encontrada');
    if (installment.status === 'PAID') throw badRequest('Parcela já está paga');

    return contractRepository.updateInstallment(installmentId, {
      status: 'PAID',
      paidAt: new Date(),
    });
  },
};
