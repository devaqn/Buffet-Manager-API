# Buffet Manager API

Sistema de **orçamento, contrato e cronograma de fornecedores** para buffets e
casas de festas (casamento, aniversário, formatura, corporativo).

Stack: **Node.js (ESM) + Express 5 + Prisma + PostgreSQL**, JWT, geração de PDF
com **Puppeteer**, **node-cron** para jobs, e ganchos prontos para **Pix** e
**WhatsApp (Baileys)**.

## Como rodar

```bash
npm install
cp .env.example .env          # ajuste DATABASE_URL e JWT_SECRET
npx prisma migrate dev --name init   # cria as tabelas
npm run dev                   # sobe a API + agenda os jobs
```

> Requer um PostgreSQL acessível pela `DATABASE_URL`. O Puppeteer baixa o
> Chromium automaticamente no `npm install`.

## Arquitetura

Separação em camadas, uma responsabilidade por arquivo:

```
src/
  config/         env centralizado
  lib/            prisma client, HttpError, asyncHandler
  middlewares/    auth (JWT) + errorHandler global
  repositories/   acesso a dados (Prisma), sempre escopado por companyId
  services/       regras de negócio
    installmentPlan.js   cálculo puro das parcelas (testável)
    pdf/                 template HTML fixo + gerador Puppeteer
  controllers/    adaptam HTTP <-> services
  routes/         mapa de endpoints
  jobs/           node-cron (alertas de tarefa + cobranças)
  integrations/   whatsapp.js e pix.js  <-- PLUGUE SUA LÓGICA AQUI
```

**Multi-tenant:** cada `Company` é um buffet. O JWT carrega o `companyId` e
todas as queries dos repositórios são filtradas por ele — um usuário nunca vê
dados de outra empresa.

## Fluxo principal

1. **Auth** — `POST /auth/register` cria empresa + primeiro usuário; `POST /auth/login`.
2. **Cliente e evento** — `POST /clients`, depois `POST /events` (o evento já
   nasce com um `Budget` vazio).
3. **Orçamento** — `POST /events/:eventId/budget/items` adiciona itens por
   categoria; o total é recalculado a cada mudança. Só editável enquanto o
   evento está em `BUDGETING`.
4. **Aprovação** — `POST /events/:eventId/budget/approve` com
   `{ downPaymentPercent, installmentCount }`:
   - em **uma transação**: recalcula o total, marca o orçamento como aprovado,
     cria o `Contract` + as `Installment`s (sinal + N parcelas) e move o evento
     para `APPROVED`;
   - **em seguida** (síncrono, fora da transação) gera o **PDF do contrato** e
     move o evento para `CONTRACTED`. Se o PDF falhar, o contrato/parcelas já
     estão salvos e a resposta traz `pdfPending: true` — regenere com
     `POST /contracts/:id/regenerate-pdf`.
5. **Cronograma de fornecedores** — `POST /events/:eventId/tasks` vincula uma
   tarefa a um fornecedor com prazo. O **job diário** marca atrasadas como
   `LATE` e alerta fornecedor + dono via WhatsApp para tarefas `PENDING`
   vencendo em ≤ `TASK_ALERT_DAYS` dias.
6. **Cobrança das parcelas** — o **job diário** marca vencidas como `OVERDUE` e,
   para parcelas `PENDING` vencendo em ≤ `INSTALLMENT_ALERT_DAYS` dias, gera a
   cobrança Pix e envia via WhatsApp (parcela → `SENT`).
7. **Dashboard** — `GET /dashboard` retorna próximos eventos, parcelas a vencer
   e tarefas de fornecedor em atraso/próximas.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/register` · `/auth/login` | autenticação |
| GET/POST | `/clients` · `/clients/:id` (GET/PATCH/DELETE) | clientes |
| GET/POST | `/events` · `/events/:id` (GET/PATCH/DELETE) | eventos |
| GET | `/events/:eventId/budget` | orçamento do evento |
| POST | `/events/:eventId/budget/items` | adicionar item |
| PATCH/DELETE | `/budget/items/:itemId` | editar/remover item |
| POST | `/events/:eventId/budget/approve` | **aprovar → contrato + parcelas** |
| GET | `/contracts/:id` · `/contracts/:id/pdf` | contrato / PDF |
| POST | `/contracts/:id/regenerate-pdf` | regerar PDF |
| POST | `/installments/:id/pay` | baixa manual de parcela |
| GET/POST | `/suppliers` · `/suppliers/:id` | fornecedores |
| GET/POST | `/events/:eventId/tasks` · `/tasks/:id` | tarefas de fornecedor |
| GET | `/dashboard` | indicadores |

Todas as rotas (exceto `/auth/*` e `/health`) exigem `Authorization: Bearer <token>`.

## Integrações a plugar (passo 5)

Os dois arquivos em `src/integrations/` são **stubs** com a assinatura pronta —
substitua o corpo pela sua lógica existente:

- **`pix.js` → `createPixCharge(charge)`** — reaproveite sua cobrança recorrente.
  Recebe `amount`, `description`, `payerName`, `payerPhone`, `externalId` (id da
  parcela, para conciliar o webhook) e deve retornar `{ pixPayload }`.
- **`whatsapp.js` → `sendWhatsAppMessage(phone, message)`** — plugue o Baileys.

Enquanto não plugados, os jobs rodam normalmente e apenas logam o que enviariam.

## Decisões de arquitetura

| Decisão | Escolha | Motivo |
|---|---|---|
| Linguagem | JavaScript (ESM) | menor atrito com Baileys/Pix já em JS |
| Template de contrato | **fixo** (HTML em `contractTemplate.js`) | simples de editar; editável por cliente fica para depois |
| Geração de PDF | **síncrona** na aprovação | volume baixo (poucas aprovações/dia); zero infra extra. Falha não desfaz o contrato |
| Parcelas | N informado na aprovação | sinal em `DOWN_PAYMENT_DUE_DAYS` dias + N mensais, teto em `LAST_INSTALLMENT_DAYS_BEFORE_EVENT` dias antes do evento |
| Cálculo de parcelas | função pura `installmentPlan.js` | última parcela absorve resíduo do arredondamento (soma fecha ao centavo) |

## Variáveis de ambiente

Veja `.env.example`. Destaques: `DATABASE_URL`, `JWT_SECRET`,
`DOWN_PAYMENT_DUE_DAYS`, `LAST_INSTALLMENT_DAYS_BEFORE_EVENT`,
`TASK_ALERT_DAYS`, `INSTALLMENT_ALERT_DAYS`, `CRON_SUPPLIER_TASKS`,
`CRON_INSTALLMENTS`, `TIMEZONE`.
