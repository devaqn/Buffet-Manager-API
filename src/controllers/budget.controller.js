import { budgetService } from '../services/budget.service.js';
import { contractService } from '../services/contract.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const budgetController = {
  /** GET /events/:eventId/budget */
  getByEvent: asyncHandler(async (req, res) => {
    res.json(await budgetService.getByEvent(req.auth.companyId, req.params.eventId));
  }),

  /** POST /events/:eventId/budget/items */
  addItem: asyncHandler(async (req, res) => {
    const budget = await budgetService.addItem(
      req.auth.companyId,
      req.params.eventId,
      req.body,
    );
    res.status(201).json(budget);
  }),

  /** PATCH /budget/items/:itemId */
  updateItem: asyncHandler(async (req, res) => {
    res.json(await budgetService.updateItem(req.auth.companyId, req.params.itemId, req.body));
  }),

  /** DELETE /budget/items/:itemId */
  removeItem: asyncHandler(async (req, res) => {
    res.json(await budgetService.removeItem(req.auth.companyId, req.params.itemId));
  }),

  /**
   * POST /events/:eventId/budget/approve
   * Aprova o orçamento → gera contrato (PDF) + parcelas.
   */
  approve: asyncHandler(async (req, res) => {
    const result = await contractService.approveBudget(
      req.auth.companyId,
      req.params.eventId,
      req.body,
    );
    // 201: contrato criado. pdfPending sinaliza se o PDF ficou para trás.
    res.status(201).json(result);
  }),
};
