import { supplierTaskService } from '../services/supplierTask.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const supplierTaskController = {
  /** GET /events/:eventId/tasks */
  listByEvent: asyncHandler(async (req, res) => {
    res.json(await supplierTaskService.listByEvent(req.auth.companyId, req.params.eventId));
  }),

  /** POST /events/:eventId/tasks */
  create: asyncHandler(async (req, res) => {
    const task = await supplierTaskService.create(
      req.auth.companyId,
      req.params.eventId,
      req.body,
    );
    res.status(201).json(task);
  }),

  /** GET /tasks/:id */
  get: asyncHandler(async (req, res) => {
    res.json(await supplierTaskService.get(req.auth.companyId, req.params.id));
  }),

  /** PATCH /tasks/:id */
  update: asyncHandler(async (req, res) => {
    res.json(await supplierTaskService.update(req.auth.companyId, req.params.id, req.body));
  }),

  /** DELETE /tasks/:id */
  remove: asyncHandler(async (req, res) => {
    await supplierTaskService.remove(req.auth.companyId, req.params.id);
    res.status(204).end();
  }),
};
