import { budgetRepository } from '../repositories/budget.repository.js';
import { badRequest, notFound, requireFields } from '../lib/httpError.js';

/** Itens de orçamento só podem mudar enquanto o evento está em BUDGETING. */
function assertEditable(eventStatus) {
  if (eventStatus !== 'BUDGETING') {
    throw badRequest(
      'O orçamento não pode mais ser alterado: o evento não está em fase de orçamento',
    );
  }
}

function parsePositiveInt(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`${field} deve ser um inteiro positivo`);
  return n;
}

function parseMoney(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw badRequest(`${field} deve ser um valor não-negativo`);
  return n.toFixed(2);
}

export const budgetService = {
  async getByEvent(companyId, eventId) {
    const budget = await budgetRepository.findByEventId(companyId, eventId);
    if (!budget) throw notFound('Orçamento não encontrado para este evento');
    return budget;
  },

  async addItem(companyId, eventId, body) {
    requireFields(body, ['category', 'description', 'quantity', 'unitPrice']);

    const budget = await this.getByEvent(companyId, eventId);
    assertEditable(budget.event.status);

    await budgetRepository.createItem(budget.id, {
      category: body.category,
      description: body.description,
      quantity: parsePositiveInt(body.quantity, 'quantity'),
      unitPrice: parseMoney(body.unitPrice, 'unitPrice'),
    });

    // Total materializado sempre em dia
    return budgetRepository.recalculateTotal(budget.id);
  },

  async updateItem(companyId, itemId, body) {
    const item = await budgetRepository.findItemById(companyId, itemId);
    if (!item) throw notFound('Item de orçamento não encontrado');
    assertEditable(item.budget.event.status);

    await budgetRepository.updateItem(itemId, {
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.quantity !== undefined
        ? { quantity: parsePositiveInt(body.quantity, 'quantity') }
        : {}),
      ...(body.unitPrice !== undefined
        ? { unitPrice: parseMoney(body.unitPrice, 'unitPrice') }
        : {}),
    });

    return budgetRepository.recalculateTotal(item.budgetId);
  },

  async removeItem(companyId, itemId) {
    const item = await budgetRepository.findItemById(companyId, itemId);
    if (!item) throw notFound('Item de orçamento não encontrado');
    assertEditable(item.budget.event.status);

    await budgetRepository.deleteItem(itemId);
    return budgetRepository.recalculateTotal(item.budgetId);
  },
};
