import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildInstallmentPlan } from '../src/services/installmentPlan.js';

function futureDate(monthsFromNow) {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsFromNow);
  return d;
}

test('sinal + parcelas fecham exatamente o valor total', () => {
  const plan = buildInstallmentPlan({
    totalValue: '10000.00',
    downPaymentPercent: '30',
    installmentCount: 3,
    eventDate: futureDate(6),
  });

  const soma = plan.reduce((s, p) => s + Number(p.amount), 0);
  assert.equal(soma.toFixed(2), '10000.00');
  assert.equal(plan[0].isDownPayment, true);
  assert.equal(plan[0].amount.toFixed(2), '3000.00');
  assert.equal(plan.length, 4); // sinal + 3 parcelas
});

test('arredondamento: última parcela absorve o resíduo de centavos', () => {
  const plan = buildInstallmentPlan({
    totalValue: '10000.00',
    downPaymentPercent: '0',
    installmentCount: 3,
    eventDate: futureDate(6),
  });

  const soma = plan.reduce((s, p) => s + Number(p.amount), 0);
  assert.equal(soma.toFixed(2), '10000.00');
  assert.equal(plan[0].amount.toFixed(2), '3333.33');
  assert.equal(plan[1].amount.toFixed(2), '3333.33');
  assert.equal(plan[2].amount.toFixed(2), '3333.34');
});

test('evento próximo: nenhuma parcela vence depois do teto pré-evento', () => {
  const eventDate = new Date();
  eventDate.setDate(eventDate.getDate() + 10);
  const lastAllowed = new Date(eventDate);
  lastAllowed.setDate(lastAllowed.getDate() - 7);

  const plan = buildInstallmentPlan({
    totalValue: '5000.00',
    downPaymentPercent: '50',
    installmentCount: 2,
    eventDate,
    lastInstallmentDaysBeforeEvent: 7,
  });

  for (const p of plan) {
    assert.ok(p.dueDate <= lastAllowed, `parcela ${p.number} venceu depois do teto`);
  }
});

test('rejeita sinal parcial sem nenhuma parcela para o restante', () => {
  assert.throws(
    () =>
      buildInstallmentPlan({
        totalValue: '1000.00',
        downPaymentPercent: '50',
        installmentCount: 0,
        eventDate: futureDate(6),
      }),
    /parcela/,
  );
});

test('rejeita downPaymentPercent fora de 0-100', () => {
  assert.throws(() =>
    buildInstallmentPlan({
      totalValue: '1000.00',
      downPaymentPercent: '150',
      installmentCount: 1,
      eventDate: futureDate(6),
    }),
  );
});

test('sinal de 100% não cria parcelas adicionais', () => {
  const plan = buildInstallmentPlan({
    totalValue: '2000.00',
    downPaymentPercent: '100',
    installmentCount: 0,
    eventDate: futureDate(6),
  });
  assert.equal(plan.length, 1);
  assert.equal(plan[0].amount.toFixed(2), '2000.00');
});
