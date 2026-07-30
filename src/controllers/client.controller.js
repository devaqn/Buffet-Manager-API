import { clientService } from '../services/client.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const clientController = {
  list: asyncHandler(async (req, res) => {
    res.json(await clientService.list(req.auth.companyId));
  }),

  get: asyncHandler(async (req, res) => {
    res.json(await clientService.get(req.auth.companyId, req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    const client = await clientService.create(req.auth.companyId, req.body);
    res.status(201).json(client);
  }),

  update: asyncHandler(async (req, res) => {
    res.json(await clientService.update(req.auth.companyId, req.params.id, req.body));
  }),

  remove: asyncHandler(async (req, res) => {
    await clientService.remove(req.auth.companyId, req.params.id);
    res.status(204).end();
  }),
};
