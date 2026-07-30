/**
 * Template FIXO do contrato em HTML/CSS (renderizado em PDF pelo Puppeteer).
 * Para ajustar cláusulas ou layout, edite apenas este arquivo.
 */

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

const fmtMoney = (value) => money.format(Number(value));
const fmtDate = (date) => dateFmt.format(new Date(date));

/** Escapa HTML de valores vindos do banco (nomes, descrições etc). */
function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * @param {object} data
 * @param {object} data.company  Empresa contratada (buffet)
 * @param {object} data.client   Cliente contratante
 * @param {object} data.event    Evento
 * @param {object} data.budget   Orçamento aprovado (com items)
 * @param {object} data.contract Contrato (totalValue, downPaymentPercent)
 * @param {Array}  data.installments Parcelas ordenadas
 */
export function renderContractHtml({ company, client, event, budget, contract, installments }) {
  const itemRows = budget.items
    .map(
      (item) => `
        <tr>
          <td>${esc(item.category)}</td>
          <td>${esc(item.description)}</td>
          <td class="num">${item.quantity}</td>
          <td class="num">${fmtMoney(item.unitPrice)}</td>
          <td class="num">${fmtMoney(Number(item.unitPrice) * item.quantity)}</td>
        </tr>`,
    )
    .join('');

  const installmentRows = installments
    .map(
      (inst) => `
        <tr>
          <td>${inst.isDownPayment ? 'Sinal' : `Parcela ${inst.number}/${installments.length - (installments[0]?.isDownPayment ? 1 : 0)}`}</td>
          <td class="num">${fmtMoney(inst.amount)}</td>
          <td class="num">${fmtDate(inst.dueDate)}</td>
        </tr>`,
    )
    .join('');

  return `
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  body {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 12px;
    color: #1a1a1a;
    margin: 0;
    line-height: 1.55;
  }
  h1 { font-size: 17px; text-align: center; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 24px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #999; padding-bottom: 4px; margin: 22px 0 10px; }
  p { margin: 6px 0; text-align: justify; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0; }
  th, td { border: 1px solid #bbb; padding: 5px 8px; text-align: left; }
  th { background: #f0f0f0; font-size: 11px; text-transform: uppercase; }
  td.num { text-align: right; white-space: nowrap; }
  .total-row td { font-weight: bold; background: #fafafa; }
  .parties td { border: none; padding: 2px 0; vertical-align: top; }
  .signatures { margin-top: 60px; display: flex; justify-content: space-between; gap: 40px; }
  .signatures div { flex: 1; text-align: center; border-top: 1px solid #333; padding-top: 6px; font-size: 11px; }
  .muted { color: #555; font-size: 11px; }
</style>
</head>
<body>
  <h1>Contrato de Prestação de Serviços de Buffet e Eventos</h1>

  <h2>1. Das Partes</h2>
  <table class="parties">
    <tr>
      <td>
        <strong>CONTRATADA:</strong> ${esc(company.name)}<br>
        ${company.document ? `CNPJ: ${esc(company.document)}<br>` : ''}
        ${company.address ? `Endereço: ${esc(company.address)}<br>` : ''}
        ${company.phone ? `Telefone: ${esc(company.phone)}` : ''}
      </td>
      <td>
        <strong>CONTRATANTE:</strong> ${esc(client.name)}<br>
        ${client.document ? `CPF/CNPJ: ${esc(client.document)}<br>` : ''}
        Telefone: ${esc(client.phone)}
        ${client.email ? `<br>E-mail: ${esc(client.email)}` : ''}
      </td>
    </tr>
  </table>

  <h2>2. Do Objeto</h2>
  <p>
    O presente contrato tem por objeto a prestação, pela CONTRATADA, dos serviços de
    buffet e organização descritos na cláusula 3, para o evento do tipo
    <strong>${esc(event.type)}</strong>, a realizar-se em <strong>${fmtDate(event.date)}</strong>,
    ${event.venue ? `no local <strong>${esc(event.venue)}</strong>,` : ''}
    para aproximadamente <strong>${event.guestCount} convidados</strong>.
  </p>

  <h2>3. Dos Serviços e Valores</h2>
  <table>
    <thead>
      <tr><th>Categoria</th><th>Descrição</th><th>Qtd.</th><th>Valor unit.</th><th>Subtotal</th></tr>
    </thead>
    <tbody>
      ${itemRows}
      <tr class="total-row">
        <td colspan="4">Valor total</td>
        <td class="num">${fmtMoney(contract.totalValue)}</td>
      </tr>
    </tbody>
  </table>

  <h2>4. Do Pagamento</h2>
  <p>
    O valor total de <strong>${fmtMoney(contract.totalValue)}</strong> será pago da seguinte
    forma: sinal de <strong>${Number(contract.downPaymentPercent)}%</strong> e o restante em
    parcelas, conforme cronograma abaixo. As cobranças serão enviadas via Pix.
  </p>
  <table>
    <thead>
      <tr><th>Parcela</th><th>Valor</th><th>Vencimento</th></tr>
    </thead>
    <tbody>${installmentRows}</tbody>
  </table>

  <h2>5. Das Obrigações da Contratada</h2>
  <p>
    A CONTRATADA se compromete a fornecer os serviços contratados com qualidade e
    pontualidade, incluindo a coordenação dos fornecedores terceirizados necessários à
    execução do evento, respondendo pela boa execução dos itens descritos na cláusula 3.
  </p>

  <h2>6. Das Obrigações do Contratante</h2>
  <p>
    O CONTRATANTE se compromete a efetuar os pagamentos nas datas acordadas, fornecer as
    informações necessárias à realização do evento com antecedência mínima de 15 (quinze)
    dias e comunicar formalmente qualquer alteração de data, local ou número de convidados.
  </p>

  <h2>7. Do Cancelamento</h2>
  <p>
    Em caso de cancelamento pelo CONTRATANTE com mais de 30 (trinta) dias de antecedência,
    será retido o valor do sinal. Com 30 (trinta) dias ou menos, será devido o valor
    integral das parcelas já vencidas, além do sinal. O cancelamento pela CONTRATADA
    obriga a devolução integral dos valores pagos, corrigidos.
  </p>

  <h2>8. Do Foro</h2>
  <p>
    Fica eleito o foro da comarca da sede da CONTRATADA para dirimir quaisquer
    controvérsias oriundas do presente contrato.
  </p>

  <p class="muted" style="margin-top: 24px;">
    Contrato gerado em ${fmtDate(contract.generatedAt ?? new Date())}.
  </p>

  <div class="signatures">
    <div>${esc(company.name)}<br>CONTRATADA</div>
    <div>${esc(client.name)}<br>CONTRATANTE</div>
  </div>
</body>
</html>`;
}
