import { eventService } from '../services/event.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const eventController = {
  list: asyncHandler(async (req, res) => {
    res.json(await eventService.list(req.auth.companyId, req.query));
  }),

  get: asyncHandler(async (req, res) => {
    res.json(await eventService.get(req.auth.companyId, req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    const event = await eventService.create(req.auth.companyId, req.body);
    res.status(201).json(event);
  }),

  update: asyncHandler(async (req, res) => {
    res.json(await eventService.update(req.auth.companyId, req.params.id, req.body));
  }),

  remove: asyncHandler(async (req, res) => {
    await eventService.remove(req.auth.companyId, req.params.id);
    res.status(204).end();
  }),
};
