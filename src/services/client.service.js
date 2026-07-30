import { clientRepository } from '../repositories/client.repository.js';
import { notFound, requireFields } from '../lib/httpError.js';

export const clientService = {
  list(companyId) {
    return clientRepository.findMany(companyId);
  },

  async get(companyId, id) {
    const client = await clientRepository.findById(companyId, id);
    if (!client) throw notFound('Cliente não encontrado');
    return client;
  },

  create(companyId, body) {
    requireFields(body, ['name', 'phone']);
    return clientRepository.create(companyId, {
      name: body.name,
      phone: body.phone,
      document: body.document ?? null,
      email: body.email ?? null,
    });
  },

  async update(companyId, id, body) {
    const { count } = await clientRepository.update(companyId, id, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.document !== undefined ? { document: body.document } : {}),
      ...(body.email !== undefined ? { email: body.email } : {}),
    });
    if (count === 0) throw notFound('Cliente não encontrado');
    return clientRepository.findById(companyId, id);
  },

  async remove(companyId, id) {
    const { count } = await clientRepository.delete(companyId, id);
    if (count === 0) throw notFound('Cliente não encontrado');
  },
};
