import { contractService } from '../services/contract.service.js';
import { storage } from '../lib/storage/index.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const contractController = {
  /** GET /contracts/:id */
  get: asyncHandler(async (req, res) => {
    res.json(await contractService.get(req.auth.companyId, req.params.id));
  }),

  /** GET /contracts/:id/pdf — entrega o PDF a partir do driver de storage ativo. */
  downloadPdf: asyncHandler(async (req, res) => {
    const key = await contractService.getPdfKey(req.auth.companyId, req.params.id);
    const buffer = await storage.read(key);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="contrato-${req.params.id}.pdf"`);
    res.send(buffer);
  }),

  /** POST /contracts/:id/regenerate-pdf — reprocessa quando a geração falhou. */
  regeneratePdf: asyncHandler(async (req, res) => {
    res.json(await contractService.regeneratePdf(req.auth.companyId, req.params.id));
  }),

  /** POST /installments/:id/pay — baixa manual de parcela. */
  payInstallment: asyncHandler(async (req, res) => {
    res.json(await contractService.markInstallmentPaid(req.auth.companyId, req.params.id));
  }),
};
