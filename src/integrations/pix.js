/**
 * Ponto de integração com Pix.
 *
 * >>> PLUGUE AQUI a sua lógica existente de geração de cobrança Pix
 * (a mesma usada na cobrança recorrente). <<<
 *
 * O job de parcelas chama esta função para cada parcela a cobrar e persiste
 * o `pixPayload` retornado na Installment correspondente.
 *
 * @param {object} charge
 * @param {string} charge.amount      Valor da parcela (string decimal, ex: "1500.00")
 * @param {string} charge.description Descrição da cobrança (ex: "Parcela 2/5 — Casamento 20/12")
 * @param {string} charge.payerName   Nome do cliente
 * @param {string} charge.payerPhone  Telefone do cliente
 * @param {string} charge.externalId  Id da Installment (para conciliar o webhook de pagamento)
 * @returns {Promise<{ pixPayload: string|null }>} payload copia-e-cola do Pix
 */
export async function createPixCharge(charge) {
  // TODO(integração): substituir pela geração real de cobrança Pix.
  console.log(`[pix:stub] cobrança de R$ ${charge.amount} — ${charge.description}`);
  return { pixPayload: null };
}
