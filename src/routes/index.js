import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimit.js';
import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authController } from '../controllers/auth.controller.js';
import { clientController } from '../controllers/client.controller.js';
import { eventController } from '../controllers/event.controller.js';
import { budgetController } from '../controllers/budget.controller.js';
import { contractController } from '../controllers/contract.controller.js';
import { supplierController } from '../controllers/supplier.controller.js';
import { supplierTaskController } from '../controllers/supplierTask.controller.js';
import { dashboardController } from '../controllers/dashboard.controller.js';

export const router = Router();

// --- Saúde --------------------------------------------------------------
// /health/live  → processo está de pé (não toca infra externa)
// /health/ready → processo consegue falar com o banco (use em probes de
//                 orquestrador — ex: Kubernetes readinessProbe)
router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.get('/health/live', (_req, res) => res.json({ status: 'ok' }));
router.get(
  '/health/ready',
  asyncHandler(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up' });
  }),
);

// --- Autenticação (público, com rate-limit mais restrito) ------------------
router.post('/auth/register', authLimiter, authController.register);
router.post('/auth/login', authLimiter, authController.login);

// --- A partir daqui, tudo exige JWT -----------------------------------------
router.use(authMiddleware);

router.post('/auth/logout', authController.logout);

// Dashboard
router.get('/dashboard', dashboardController.summary);

// Clientes
router.get('/clients', clientController.list);
router.post('/clients', clientController.create);
router.get('/clients/:id', clientController.get);
router.patch('/clients/:id', clientController.update);
router.delete('/clients/:id', clientController.remove);

// Eventos
router.get('/events', eventController.list);
router.post('/events', eventController.create);
router.get('/events/:id', eventController.get);
router.patch('/events/:id', eventController.update);
router.delete('/events/:id', eventController.remove);

// Orçamento (aninhado no evento)
router.get('/events/:eventId/budget', budgetController.getByEvent);
router.post('/events/:eventId/budget/items', budgetController.addItem);
router.post('/events/:eventId/budget/approve', budgetController.approve);
router.patch('/budget/items/:itemId', budgetController.updateItem);
router.delete('/budget/items/:itemId', budgetController.removeItem);

// Contratos e parcelas
router.get('/contracts/:id', contractController.get);
router.get('/contracts/:id/pdf', contractController.downloadPdf);
router.post('/contracts/:id/regenerate-pdf', contractController.regeneratePdf);
router.post('/installments/:id/pay', contractController.payInstallment);

// Fornecedores
router.get('/suppliers', supplierController.list);
router.post('/suppliers', supplierController.create);
router.get('/suppliers/:id', supplierController.get);
router.patch('/suppliers/:id', supplierController.update);
router.delete('/suppliers/:id', supplierController.remove);

// Tarefas de fornecedor (cronograma)
router.get('/events/:eventId/tasks', supplierTaskController.listByEvent);
router.post('/events/:eventId/tasks', supplierTaskController.create);
router.get('/tasks/:id', supplierTaskController.get);
router.patch('/tasks/:id', supplierTaskController.update);
router.delete('/tasks/:id', supplierTaskController.remove);
