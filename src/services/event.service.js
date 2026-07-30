import { eventRepository } from '../repositories/event.repository.js';
import { clientRepository } from '../repositories/client.repository.js';
import { badRequest, notFound, requireFields } from '../lib/httpError.js';
import { parsePagination, paginated } from '../lib/pagination.js';

const EVENT_TYPES = ['casamento', 'aniversário', 'formatura', 'corporativo', 'outro'];
const EVENT_STATUSES = ['BUDGETING', 'APPROVED', 'CONTRACTED', 'COMPLETED', 'CANCELLED'];

function parseDate(value, field) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest(`Data inválida em "${field}"`);
  return date;
}

export const eventService = {
  async list(companyId, query) {
    const filters = {
      status: query.status && EVENT_STATUSES.includes(query.status) ? query.status : undefined,
      from: query.from ? parseDate(query.from, 'from') : undefined,
      to: query.to ? parseDate(query.to, 'to') : undefined,
    };
    const pagination = parsePagination(query);
    const [data, total] = await Promise.all([
      eventRepository.findMany(companyId, { ...filters, ...pagination }),
      eventRepository.count(companyId, filters),
    ]);
    return paginated(data, total, pagination);
  },

  async get(companyId, id) {
    const event = await eventRepository.findById(companyId, id);
    if (!event) throw notFound('Evento não encontrado');
    return event;
  },

  async create(companyId, body) {
    requireFields(body, ['clientId', 'type', 'date', 'guestCount']);

    if (!EVENT_TYPES.includes(body.type)) {
      throw badRequest(`Tipo de evento inválido. Use: ${EVENT_TYPES.join(', ')}`);
    }

    const date = parseDate(body.date, 'date');
    if (date < new Date()) throw badRequest('A data do evento deve ser futura');

    const guestCount = Number(body.guestCount);
    if (!Number.isInteger(guestCount) || guestCount <= 0) {
      throw badRequest('guestCount deve ser um inteiro positivo');
    }

    // Garante que o cliente pertence à empresa antes de vincular
    const client = await clientRepository.findById(companyId, body.clientId);
    if (!client) throw notFound('Cliente não encontrado');

    // O repositório cria o evento já com o Budget vazio (1:1)
    return eventRepository.create(companyId, {
      clientId: body.clientId,
      type: body.type,
      date,
      guestCount,
      venue: body.venue ?? null,
    });
  },

  async update(companyId, id, body) {
    const data = {};
    if (body.type !== undefined) {
      if (!EVENT_TYPES.includes(body.type)) {
        throw badRequest(`Tipo de evento inválido. Use: ${EVENT_TYPES.join(', ')}`);
      }
      data.type = body.type;
    }
    if (body.date !== undefined) data.date = parseDate(body.date, 'date');
    if (body.guestCount !== undefined) {
      const guestCount = Number(body.guestCount);
      if (!Number.isInteger(guestCount) || guestCount <= 0) {
        throw badRequest('guestCount deve ser um inteiro positivo');
      }
      data.guestCount = guestCount;
    }
    if (body.venue !== undefined) data.venue = body.venue;
    // Transições manuais permitidas (ex: COMPLETED após o evento, CANCELLED).
    // APPROVED/CONTRACTED são atribuídos pelo fluxo de aprovação, não aqui.
    if (body.status !== undefined) {
      if (!['COMPLETED', 'CANCELLED', 'BUDGETING'].includes(body.status)) {
        throw badRequest('Status só pode ser alterado manualmente para BUDGETING, COMPLETED ou CANCELLED');
      }
      data.status = body.status;
    }

    const { count } = await eventRepository.update(companyId, id, data);
    if (count === 0) throw notFound('Evento não encontrado');
    return eventRepository.findById(companyId, id);
  },

  async remove(companyId, id) {
    const { count } = await eventRepository.delete(companyId, id);
    if (count === 0) throw notFound('Evento não encontrado');
  },
};
