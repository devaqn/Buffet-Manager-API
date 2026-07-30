import { supplierService } from '../services/supplier.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const supplierController = {
  list: asyncHandler(async (req, res) => {
    res.json(await supplierService.list(req.auth.companyId, req.query));
  }),

  get: asyncHandler(async (req, res) => {
    res.json(await supplierService.get(req.auth.companyId, req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    const supplier = await supplierService.create(req.auth.companyId, req.body);
    res.status(201).json(supplier);
  }),

  update: asyncHandler(async (req, res) => {
    res.json(await supplierService.update(req.auth.companyId, req.params.id, req.body));
  }),

  remove: asyncHandler(async (req, res) => {
    await supplierService.remove(req.auth.companyId, req.params.id);
    res.status(204).end();
  }),
};
