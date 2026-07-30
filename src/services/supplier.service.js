import { supplierRepository } from '../repositories/supplier.repository.js';
import { notFound, requireFields } from '../lib/httpError.js';
import { parsePagination, paginated } from '../lib/pagination.js';

export const supplierService = {
  async list(companyId, query) {
    const filters = { category: query.category };
    const pagination = parsePagination(query);
    const [data, total] = await Promise.all([
      supplierRepository.findMany(companyId, { ...filters, ...pagination }),
      supplierRepository.count(companyId, filters),
    ]);
    return paginated(data, total, pagination);
  },

  async get(companyId, id) {
    const supplier = await supplierRepository.findById(companyId, id);
    if (!supplier) throw notFound('Fornecedor não encontrado');
    return supplier;
  },

  create(companyId, body) {
    requireFields(body, ['name', 'category', 'phone']);
    return supplierRepository.create(companyId, {
      name: body.name,
      category: body.category,
      phone: body.phone,
    });
  },

  async update(companyId, id, body) {
    const { count } = await supplierRepository.update(companyId, id, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
    });
    if (count === 0) throw notFound('Fornecedor não encontrado');
    return supplierRepository.findById(companyId, id);
  },

  async remove(companyId, id) {
    const { count } = await supplierRepository.delete(companyId, id);
    if (count === 0) throw notFound('Fornecedor não encontrado');
  },
};
