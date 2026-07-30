/**
 * Erro com status HTTP — lançado pelos services e convertido em resposta
 * JSON pelo middleware de erro.
 */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const unauthorized = (message = 'Não autenticado') => new HttpError(401, message);
export const notFound = (message = 'Recurso não encontrado') => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

/**
 * Valida presença de campos obrigatórios no corpo da requisição.
 * Lança 400 listando os campos ausentes.
 */
export function requireFields(body, fields) {
  const missing = fields.filter(
    (f) => body?.[f] === undefined || body?.[f] === null || body?.[f] === '',
  );
  if (missing.length > 0) {
    throw badRequest(`Campos obrigatórios ausentes: ${missing.join(', ')}`);
  }
}
