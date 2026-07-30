/**
 * Envolve um handler async e encaminha rejeições para o next(err).
 * Express 5 já captura promises rejeitadas, mas manter isto explícito deixa
 * os controllers portáveis e o fluxo de erro óbvio.
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
