import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderContractHtml } from '../src/services/pdf/contractTemplate.js';
import { htmlToPdfBuffer, closePdfBrowser } from '../src/services/pdf/pdfGenerator.js';
import { localStorage } from '../src/lib/storage/localStorage.js';

// Ponta a ponta: template HTML -> Puppeteer -> Buffer -> storage local.
// Não depende de Postgres — só do Chromium do Puppeteer.
test('gera um PDF de contrato válido e grava/lê via storage local', async (t) => {
  const html = renderContractHtml({
    company: { name: 'Buffet Exemplo Ltda', document: '00.000.000/0001-00', address: 'Rua A, 123', phone: '5511999990000' },
    client: { name: 'Maria Silva', document: '000.000.000-00', phone: '5511988887777', email: 'maria@example.com' },
    event: { type: 'casamento', date: new Date('2026-12-20'), venue: 'Salão Jardim', guestCount: 120 },
    budget: {
      items: [
        { category: 'comida', description: 'Buffet completo', quantity: 120, unitPrice: 150 },
        { category: 'decoração', description: 'Decoração floral', quantity: 1, unitPrice: 3000 },
      ],
    },
    contract: { totalValue: 21000, downPaymentPercent: 30, generatedAt: new Date() },
    installments: [
      { isDownPayment: true, number: 0, amount: 6300, dueDate: new Date('2026-08-06') },
      { isDownPayment: false, number: 1, amount: 7350, dueDate: new Date('2026-09-06') },
      { isDownPayment: false, number: 2, amount: 7350, dueDate: new Date('2026-10-06') },
    ],
  });

  assert.ok(html.includes('Maria Silva'));
  assert.ok(html.includes('Buffet Exemplo Ltda'));

  const buffer = await htmlToPdfBuffer(html);
  assert.ok(buffer.subarray(0, 5).toString('latin1') === '%PDF-', 'deve começar com o cabeçalho %PDF-');
  assert.ok(buffer.length > 1000, 'PDF gerado parece vazio demais');

  const key = `test/contract-sample-${Date.now()}.pdf`;
  await localStorage.save(key, buffer);
  const read = await localStorage.read(key);
  assert.ok(read.equals(buffer));
  await localStorage.remove(key);

  t.after(async () => {
    await closePdfBrowser();
  });
});
