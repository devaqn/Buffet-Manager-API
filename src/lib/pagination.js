/**
 * Normaliza `?page=&pageSize=` da query string em parâmetros seguros para o
 * Prisma (skip/take), com teto em `maxPageSize` para evitar que alguém peça
 * a tabela inteira de uma vez.
 */
export function parsePagination(query, { defaultPageSize = 20, maxPageSize = 100 } = {}) {
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const pageSize = Math.min(
    maxPageSize,
    Math.max(1, Math.trunc(Number(query.pageSize)) || defaultPageSize),
  );
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

/** Monta o envelope { data, meta } padrão de respostas paginadas. */
export function paginated(data, total, { page, pageSize }) {
  return {
    data,
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
