import { Prisma } from '@prisma/client';
import { addDays, addMonths, startOfDay, subDays } from 'date-fns';
import { badRequest } from '../lib/httpError.js';

const { Decimal } = Prisma;

/**
 * Monta o plano de parcelas de um contrato. Função pura — não toca no banco.
 *
 * Regras:
 *  - Sinal = totalValue * downPaymentPercent%, vencendo `downPaymentDueDays`
 *    dias após a aprovação.
 *  - O restante é dividido em `installmentCount` parcelas mensais a partir de
 *    1 mês após o sinal.
 *  - Nenhuma parcela pode vencer depois de `lastInstallmentDaysBeforeEvent`
 *    dias antes do evento — datas que passariam desse limite são puxadas para
 *    ele (e nunca para antes de hoje, para eventos muito próximos).
 *  - Arredondamento: cada parcela é truncada em 2 casas e a ÚLTIMA absorve a
 *    diferença, garantindo que a soma feche exatamente com o total.
 *
 * @returns {Array<{number:number,isDownPayment:boolean,amount:Prisma.Decimal,dueDate:Date}>}
 */
export function buildInstallmentPlan({
  totalValue,
  downPaymentPercent,
  installmentCount,
  eventDate,
  referenceDate = new Date(),
  downPaymentDueDays = 7,
  lastInstallmentDaysBeforeEvent = 7,
}) {
  const total = new Decimal(totalValue);
  const percent = new Decimal(downPaymentPercent);
  const count = Number(installmentCount);

  // --- Validações de negócio -------------------------------------------------
  if (total.lte(0)) throw badRequest('O orçamento precisa ter valor total maior que zero');
  if (percent.lt(0) || percent.gt(100)) {
    throw badRequest('downPaymentPercent deve estar entre 0 e 100');
  }
  if (!Number.isInteger(count) || count < 0 || count > 36) {
    throw badRequest('installmentCount deve ser um inteiro entre 0 e 36');
  }

  const downPayment = total.mul(percent).div(100).toDecimalPlaces(2);
  const remaining = total.minus(downPayment);

  if (remaining.gt(0) && count === 0) {
    throw badRequest(
      'Com sinal menor que 100%, informe pelo menos 1 parcela para o valor restante',
    );
  }

  // --- Datas -----------------------------------------------------------------
  const today = startOfDay(referenceDate);
  const lastAllowed = subDays(startOfDay(eventDate), lastInstallmentDaysBeforeEvent);

  /** Nunca depois do limite pré-evento, nunca antes de hoje. */
  const clampDate = (date) => {
    const clamped = date > lastAllowed ? lastAllowed : date;
    return clamped < today ? today : clamped;
  };

  const installments = [];
  const downPaymentDue = clampDate(addDays(today, downPaymentDueDays));

  if (downPayment.gt(0)) {
    installments.push({
      number: 0,
      isDownPayment: true,
      amount: downPayment,
      dueDate: downPaymentDue,
    });
  }

  // --- Parcelas mensais ------------------------------------------------------
  if (remaining.gt(0)) {
    const base = remaining.div(count).toDecimalPlaces(2, Decimal.ROUND_DOWN);
    for (let i = 1; i <= count; i += 1) {
      const isLast = i === count;
      // A última parcela absorve o resíduo do arredondamento
      const amount = isLast ? remaining.minus(base.mul(count - 1)) : base;
      installments.push({
        number: i,
        isDownPayment: false,
        amount,
        dueDate: clampDate(addMonths(downPaymentDue, i)),
      });
    }
  }

  return installments;
}
