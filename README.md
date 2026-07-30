# Buffet Manager API

Sistema de **orçamento, contrato e cronograma de fornecedores** para buffets e
casas de festas (casamento, aniversário, formatura, corporativo).

Stack: **Node.js (ESM) + Express 5 + Prisma + PostgreSQL**, JWT, geração de PDF
com **Puppeteer**, **node-cron** para jobs, e ganchos prontos para **Pix** e
**WhatsApp (Baileys)**.

## Como rodar (desenvolvimento)

```bash
npm install
cp .env.example .env          # ajuste DATABASE_URL, JWT_SECRET, CORS_ORIGIN
npx prisma migrate deploy     # aplica a migration inicial versionada
npm run dev                   # sobe a API + agenda os jobs
```

Ou, com Docker (sobe API + Postgres):

```bash
docker compose up --build
```

> O Puppeteer baixa o Chromium automaticamente no `npm install`. Se a
> instalação do Chrome ficar corrompida (erro "Could not find Chrome"), rode
> `npx puppeteer browsers install chrome`.

## Testes

```bash
npm test
```

Roda com `node --test` (nativo, sem dependência extra): cobre o cálculo de
parcelas (`installmentPlan.js`, incluindo arredondamento e datas-limite),
round-trip do storage local, e uma geração real de PDF ponta a ponta
(template → Puppeteer → storage). Nenhum teste precisa de Postgres — os que
dependem de banco (repositories/services com Prisma) **não têm cobertura
automatizada ainda**; veja a seção "O que falta" abaixo.

## Arquitetura

```
src/
  config/         env centralizado + validação de segurança para produção
  lib/
    storage/      driver local (disco) ou s3 (S3/R2/MinIO), trocável por env
    logger.js     logging estruturado (pino)
    prisma.js, httpError.js, asyncHandler.js, pagination.js
  middlewares/    auth (JWT + revogação), rateLimit, errorHandler
  repositories/   acesso a dados (Prisma), sempre escopado por companyId
  services/       regras de negócio
    installmentPlan.js   cálculo puro das parcelas (testado)
    pdf/                 template HTML fixo + gerador Puppeteer (retorna Buffer)
  controllers/    adaptam HTTP <-> services
  routes/         mapa de endpoints
  jobs/           node-cron (alertas de tarefa, cobranças, limpeza de tokens)
  integrations/   whatsapp.js e pix.js  <-- PLUGUE SUA LÓGICA AQUI
test/             testes automatizados (node:test)
```

**Multi-tenant:** cada `Company` é um buffet. O JWT carrega o `companyId` e
todas as queries dos repositórios são filtradas por ele.

## Fluxo principal

1. **Auth** — `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`
   (revoga o token atual imediatamente, mesmo tendo `JWT_EXPIRES_IN` longo).
2. **Cliente e evento** — `POST /clients`, depois `POST /events`.
3. **Orçamento** — `POST /events/:eventId/budget/items` adiciona itens; total
   recalculado a cada mudança. Só editável em `BUDGETING`.
4. **Aprovação** — `POST /events/:eventId/budget/approve` com
   `{ downPaymentPercent, installmentCount }`: em uma transação cria
   `Contract` + `Installment`s e move para `APPROVED`; em seguida gera o PDF
   (síncrono) e move para `CONTRACTED`. Falha no PDF não desfaz o contrato —
   resposta traz `pdfPending: true`, regenere com
   `POST /contracts/:id/regenerate-pdf`.
5. **Cronograma de fornecedores** — job diário marca `LATE` e alerta
   fornecedor + dono via WhatsApp para tarefas vencendo em breve.
6. **Cobrança das parcelas** — job diário marca `OVERDUE` e, para parcelas
   vencendo em breve, gera cobrança Pix + WhatsApp.
7. **Dashboard** — `GET /dashboard`.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/register` · `/auth/login` · `/auth/logout` | autenticação (rate-limited) |
| GET | `/health`, `/health/live`, `/health/ready` | liveness / readiness (checa banco) |
| GET/POST | `/clients` · `/clients/:id` (GET/PATCH/DELETE) | clientes (paginado) |
| GET/POST | `/events` · `/events/:id` (GET/PATCH/DELETE) | eventos (paginado) |
| GET | `/events/:eventId/budget` | orçamento do evento |
| POST | `/events/:eventId/budget/items` | adicionar item |
| PATCH/DELETE | `/budget/items/:itemId` | editar/remover item |
| POST | `/events/:eventId/budget/approve` | **aprovar → contrato + parcelas** |
| GET | `/contracts/:id` · `/contracts/:id/pdf` | contrato / PDF |
| POST | `/contracts/:id/regenerate-pdf` | regerar PDF |
| POST | `/installments/:id/pay` | baixa manual de parcela |
| GET/POST | `/suppliers` · `/suppliers/:id` | fornecedores (paginado) |
| GET/POST | `/events/:eventId/tasks` · `/tasks/:id` | tarefas de fornecedor |
| GET | `/dashboard` | indicadores |

Todas as rotas (exceto `/auth/*` e `/health*`) exigem `Authorization: Bearer <token>`.

**Listagens paginadas** (`/clients`, `/events`, `/suppliers`) aceitam
`?page=1&pageSize=20` (máx. 100) e respondem `{ data: [...], meta: { page,
pageSize, total, totalPages } }` em vez de um array simples.

## Integrações a plugar (passo 5 do escopo original)

`src/integrations/pix.js` (`createPixCharge`) e `src/integrations/whatsapp.js`
(`sendWhatsAppMessage`) são stubs com assinatura pronta — substitua o corpo
pela sua lógica existente. Enquanto não plugados, os jobs rodam e só logam o
que enviariam.

---

## O que foi feito para produção

Meça o que segue como "resolvido no código", não como "pronto para receber
tráfego real sem revisão" — leia a seção seguinte antes de ir ao ar.

- **Segurança HTTP**: `helmet`, CORS restritivo por padrão (`CORS_ORIGIN`),
  `express-rate-limit` (geral + limite mais rígido em `/auth/*`), `compression`.
- **Boot seguro**: `assertProductionSafety()` (`src/config/env.js`) falha o
  processo antes de abrir a porta se `NODE_ENV=production` e faltar
  `JWT_SECRET` forte, `DATABASE_URL`, `CORS_ORIGIN` ou credenciais S3
  incompletas — em vez de subir inseguro silenciosamente.
- **Revogação de sessão**: `POST /auth/logout` grava o `jti` do token numa
  denylist (`RevokedToken`); `authMiddleware` checa a cada requisição. Limpeza
  de tokens expirados roda dentro do job diário existente.
- **Logging estruturado**: `pino` + `pino-http` (JSON, redige o header
  `Authorization`) no lugar de `console.log/error`.
- **Paginação**: `/clients`, `/events`, `/suppliers` não retornam mais listas
  ilimitadas.
- **Storage do PDF desacoplado do disco local**: driver `local` ou `s3`
  (compatível com S3/R2/Backblaze/MinIO) via `STORAGE_DRIVER` — ver seção
  própria abaixo, é o item mais provável de te pegar num deploy real.
- **Migration inicial commitada** (`prisma/migrations/20260730000000_init`) —
  `prisma migrate deploy` funciona direto em produção, sem precisar de
  shadow database (diferente de `migrate dev`).
- **Health checks separados**: `/health/live` (processo de pé) e
  `/health/ready` (processo consegue falar com o Postgres) — use o segundo em
  probes de orquestrador.
- **Puppeteer em container**: `Dockerfile` usa o Chromium do `apt` (mais
  confiável que o baixado pelo npm em imagens Linux) e `--no-sandbox` (padrão
  aceito para Chrome headless dentro de containers).
- **Testes automatizados** (`npm test`, sem precisar de Postgres): cálculo de
  parcelas, storage local, e uma geração real de PDF ponta a ponta — foi isso
  que pegou um bug real: `page.pdf()` do Puppeteer 24.x retorna `Uint8Array`,
  não `Buffer`, e isso foi corrigido em `pdfGenerator.js`.
- **CI básico** (`.github/workflows/ci.yml`): roda `npm test` a cada push/PR.
- **Shutdown gracioso + rede de segurança**: `SIGINT`/`SIGTERM` fecham
  servidor, browser do Puppeteer e conexão do Prisma; `uncaughtException` /
  `unhandledRejection` logam e encerram o processo em vez de deixá-lo num
  estado inconsistente (para o orquestrador reiniciar limpo).

## O que falta — e como resolver

Cada item abaixo exige uma decisão sua, uma credencial que não tenho, ou
infraestrutura que não existe neste ambiente para eu testar de verdade. Não
implementei "no escuro" o que eu não conseguia validar.

### 1. Banco de dados gerenciado + backup
Hoje aponta pro Postgres que você subir. Para produção:
- Use um Postgres gerenciado (Neon, Supabase, RDS, DigitalOcean Managed DB) —
  todos oferecem backup automático e point-in-time recovery.
- Depois de criar a instância: `DATABASE_URL=<connection string>` e rode
  `npx prisma migrate deploy`.
- Confirme no painel do provedor que o backup automático está ativo e teste
  um restore pelo menos uma vez antes de ir ao ar.

### 2. TLS / domínio / reverse proxy
A API sobe em HTTP puro na porta `PORT`. Em produção:
- Ou use um PaaS que já termina TLS (Render, Railway, Fly.io), ou coloque um
  Nginx/Caddy na frente com certificado (Let's Encrypt via Certbot ou Caddy
  automático).
- Se ficar atrás de proxy/load balancer, defina `TRUST_PROXY=true` — sem isso
  o rate-limit por IP vê o IP do proxy, não do cliente real.

### 3. Segredos
- Gere um `JWT_SECRET` forte: `openssl rand -base64 48`.
- Nunca commite `.env`. Use o cofre de segredos do seu provedor (Render
  Secrets, Railway Variables, AWS Secrets Manager, Doppler).
- `assertProductionSafety()` já bloqueia o boot se isso não estiver feito —
  mas ela só vê o que está no ambiente onde a API roda, então configure lá.

### 4. Armazenamento do contrato em PDF (S3), se for hospedar em PaaS
O driver `local` grava em `storage/contracts/` no disco do processo. **Se sua
plataforma tiver filesystem efêmero** (Heroku, Render, Railway, a maioria dos
PaaS — o disco é limpo a cada deploy/restart), você **vai perder os PDFs já
gerados**. Para resolver:
1. Crie um bucket (S3, Cloudflare R2, Backblaze B2) e um usuário/API key com
   permissão só de `PutObject`/`GetObject`/`HeadObject`/`DeleteObject` nesse
   bucket (não use credenciais de conta raiz).
2. Defina `STORAGE_DRIVER=s3` e as variáveis `S3_*` no `.env.example`.
3. **Teste manualmente** um `POST /events/:eventId/budget/approve` e depois
   `GET /contracts/:id/pdf` — implementei o driver (`src/lib/storage/s3Storage.js`)
   seguindo a API oficial do AWS SDK v3, mas não pude validar contra um bucket
   real neste ambiente (sem credenciais). Se algo não bater, o ponto de
   entrada é esse arquivo.
- Se seu servidor for uma VPS com disco persistente, `local` é uma escolha
  válida — só não é portável entre instâncias.

### 5. WhatsApp (Baileys) em produção
Isso não é algo que eu resolvo no código porque depende do seu número/sessão
real:
- **Persistência da sessão de autenticação** (`useMultiFileAuthState` ou
  equivalente) num volume que sobreviva a restarts — senão você escaneia o QR
  de novo a cada deploy.
- **Reconexão**: trate `connection.update` com `DisconnectReason` e
  reconecte automaticamente (exceto em logout explícito).
- **Risco de banimento do número**: WhatsApp limita/bane números com volume
  alto ou padrão de bot muito repetitivo. Para volume sério, considere a
  WhatsApp Business API oficial (Cloud API da Meta) em vez do Baileys.
- Depois de plugar, teste desconexão/reconexão manualmente antes de contar
  com os alertas automáticos do job diário.

### 6. Pix em produção
- O webhook de confirmação de pagamento do seu PSP precisa **verificar
  assinatura** (não confie em payload não autenticado) e processar de forma
  **idempotente** (o mesmo evento pode chegar mais de uma vez) — ao confirmar
  pagamento, use `externalId` (o id da `Installment`, já passado em
  `createPixCharge`) para achar a parcela e faça o update condicionado a
  `status != 'PAID'`.
- Esse endpoint de webhook ainda não existe neste projeto — quando você
  plugar sua lógica Pix real, é o próximo passo natural (ex:
  `POST /webhooks/pix` → valida assinatura → `markInstallmentPaid`).
- Teste no sandbox do seu PSP antes de produção.

### 7. Observabilidade (erros e métricas)
Não configurei Sentry/Datadog/Grafana porque exigem uma conta e DSN seus.
Pontos de entrada já prontos para você plugar:
- `src/middlewares/errorHandler.js` — adicione `Sentry.captureException(err)`
  antes do `logger.error`.
- `src/server.js` — os handlers de `uncaughtException`/`unhandledRejection`
  já centralizam onde reportar.
- Como os logs já são JSON estruturado (pino), qualquer coletor (Loki,
  CloudWatch, Datadog) consome sem parsing extra — só redirecione o stdout.

### 8. Teste de carga
Nenhum teste de carga foi rodado. Antes de anunciar o sistema para múltiplos
clientes simultâneos, rode um script básico de `k6` ou `Artillery` contra um
ambiente de staging, prestando atenção especial em:
- `POST /events/:eventId/budget/approve` (o caminho mais pesado: transação +
  Puppeteer).
- Os jobs diários, se o volume de tarefas/parcelas crescer muito (hoje
  processam tudo em memória num único loop `for`).

### 9. Row-Level Security (RLS) no Postgres — reforço opcional
O isolamento multi-tenant hoje é 100% em nível de aplicação (todo repository
filtra por `companyId`). Isso é sólido se o código for revisado com
cuidado, mas um bug num repository poderia, em tese, vazar dado entre
empresas. RLS no Postgres adicionaria uma segunda camada de proteção no
próprio banco. Não implementei porque fazer isso direito exige `SET LOCAL
app.company_id` por conexão do pool do Prisma e testar contra um Postgres
real — arriscado de fazer sem um banco para validar. Se quiser essa camada
extra depois, o padrão geral é:
1. Política RLS por tabela filtrando por uma variável de sessão.
2. Middleware do Prisma (`$extends` ou `$use`) que roda `SET LOCAL
   app.company_id = $1` no início de cada transação/requisição.

### 10. Reset de senha / verificação de e-mail
Não existe fluxo de "esqueci minha senha" nem verificação de e-mail no
cadastro — exigiria um provedor de e-mail (SMTP, SendGrid, Resend) que não
tenho credenciais para configurar. Esboço de como resolver quando tiver:
1. Tabela `PasswordResetToken` (token opaco + expiração, como já fiz para
   `RevokedToken`).
2. `POST /auth/forgot-password` gera o token e envia e-mail com link.
3. `POST /auth/reset-password` valida o token e atualiza `passwordHash`.

### 11. Auditoria e soft delete
- `Client`/`Supplier` usam **hard delete** hoje, mas a FK `Event.clientId` é
  `RESTRICT` — ou seja, o Postgres já impede apagar um cliente com eventos
  vinculados (a API responde 409). Isso cobre o caso mais grave.
- Não há trilha de auditoria (quem alterou o quê). Se isso for exigido
  (ex: por contrato ou por compliance), é um `AuditLog` genérico
  (tabela + middleware) — decisão de escopo que prefiro alinhar com você
  antes de implementar, porque afeta todos os `services`.

### 12. Atualização do Prisma (6 → 7)
Há uma versão major do Prisma disponível. Não atualizei porque é uma
mudança com breaking changes que merece ser testada isoladamente, não
misturada com hardening de produção. Quando for o momento:
```bash
npm i --save-dev prisma@latest && npm i @prisma/client@latest
```
e siga o guia oficial de migração antes de rodar em produção.

---

## Variáveis de ambiente

Veja `.env.example` para a lista completa e comentada. Destaques novos desta
rodada: `NODE_ENV`, `TRUST_PROXY`, `CORS_ORIGIN`, `LOG_LEVEL`,
`RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `STORAGE_DRIVER` (+ `S3_*`).
