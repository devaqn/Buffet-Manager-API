/**
 * Ponto de integração com WhatsApp (Baileys).
 *
 * >>> PLUGUE AQUI a sua lógica existente de envio via Baileys. <<<
 * Toda a aplicação envia mensagens exclusivamente por esta função,
 * então basta trocar a implementação abaixo pela real.
 *
 * @param {string} phone   Telefone no formato usado pelo seu bot (ex: 5511999999999)
 * @param {string} message Texto da mensagem
 */
export async function sendWhatsAppMessage(phone, message) {
  // TODO(integração): substituir pelo envio real via Baileys.
  console.log(`[whatsapp:stub] para ${phone}:\n${message}\n`);
  return { sent: false, stub: true };
}
