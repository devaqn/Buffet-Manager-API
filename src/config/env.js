import 'dotenv/config';

/**
 * Configuração centralizada — todo acesso a process.env passa por aqui,
 * com defaults sensatos para desenvolvimento.
 */
export const env = {
  port: Number(process.env.PORT ?? 3333),

  jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-trocar-em-producao',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',

  timezone: process.env.TIMEZONE ?? 'America/Sao_Paulo',

  // Jobs
  taskAlertDays: Number(process.env.TASK_ALERT_DAYS ?? 3),
  installmentAlertDays: Number(process.env.INSTALLMENT_ALERT_DAYS ?? 3),
  cronSupplierTasks: process.env.CRON_SUPPLIER_TASKS ?? '0 8 * * *',
  cronInstallments: process.env.CRON_INSTALLMENTS ?? '30 8 * * *',

  // Regras de parcelamento
  downPaymentDueDays: Number(process.env.DOWN_PAYMENT_DUE_DAYS ?? 7),
  lastInstallmentDaysBeforeEvent: Number(
    process.env.LAST_INSTALLMENT_DAYS_BEFORE_EVENT ?? 7,
  ),
};
