import { supplierTaskRepository } from '../repositories/supplierTask.repository.js';
import { supplierRepository } from '../repositories/supplier.repository.js';
import { eventRepository } from '../repositories/event.repository.js';
import { badRequest, notFound, requireFields } from '../lib/httpError.js';

const TASK_STATUSES = ['PENDING', 'CONFIRMED', 'DONE', 'LATE'];

function parseDate(value, field) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest(`Data inválida em "${field}"`);
  return date;
}

export const supplierTaskService = {
  listByEvent(companyId, eventId) {
    return supplierTaskRepository.findByEvent(companyId, eventId);
  },

  async get(companyId, id) {
    const task = await supplierTaskRepository.findById(companyId, id);
    if (!task) throw notFound('Tarefa não encontrada');
    return task;
  },

  /** Cria tarefa validando que evento E fornecedor pertencem à empresa. */
  async create(companyId, eventId, body) {
    requireFields(body, ['supplierId', 'description', 'deadline']);

    const event = await eventRepository.findById(companyId, eventId);
    if (!event) throw notFound('Evento não encontrado');

    const supplier = await supplierRepository.findById(companyId, body.supplierId);
    if (!supplier) throw notFound('Fornecedor não encontrado');

    return supplierTaskRepository.create({
      eventId,
      supplierId: body.supplierId,
      description: body.description,
      deadline: parseDate(body.deadline, 'deadline'),
    });
  },

  async update(companyId, id, body) {
    const task = await supplierTaskRepository.findById(companyId, id);
    if (!task) throw notFound('Tarefa não encontrada');

    const data = {};
    if (body.description !== undefined) data.description = body.description;
    if (body.deadline !== undefined) data.deadline = parseDate(body.deadline, 'deadline');
    if (body.status !== undefined) {
      if (!TASK_STATUSES.includes(body.status)) {
        throw badRequest(`Status inválido. Use: ${TASK_STATUSES.join(', ')}`);
      }
      data.status = body.status;
    }

    return supplierTaskRepository.update(id, data);
  },

  async remove(companyId, id) {
    const task = await supplierTaskRepository.findById(companyId, id);
    if (!task) throw notFound('Tarefa não encontrada');
    await supplierTaskRepository.delete(id);
  },
};
