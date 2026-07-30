import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { contractService } from '../services/contract.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const contractController = {
  /** GET /contracts/:id */
  get: asyncHandler(async (req, res) => {
    res.json(await contractService.get(req.auth.companyId, req.params.id));
  }),

  /** GET /contracts/:id/pdf — faz streaming do PDF gerado. */
  downloadPdf: asyncHandler(async (req, res) => {
    const pdfPath = await contractService.getPdfPath(req.auth.companyId, req.params.id);
    await stat(pdfPath); // 404 via errorHandler se o arquivo sumiu
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="contrato-${req.params.id}.pdf"`);
    createReadStream(pdfPath).pipe(res);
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
