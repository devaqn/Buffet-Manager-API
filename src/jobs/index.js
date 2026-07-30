import cron from 'node-cron';
import { env } from '../config/env.js';
import { runSupplierTaskAlerts } from './supplierTaskAlerts.job.js';
import { runInstallmentCharges } from './installmentCharges.job.js';

/**
 * Registra os jobs agendados (node-cron). Cada execução é protegida por
 * try/catch para que uma falha não derrube o processo nem impeça o próximo
 * agendamento.
 */
export function startJobs() {
  const options = { timezone: env.timezone };

  cron.schedule(
    env.cronSupplierTasks,
    () => runSupplierTaskAlerts().catch((e) => console.error('[job:supplierTaskAlerts] erro:', e)),
    options,
  );

  cron.schedule(
    env.cronInstallments,
    () => runInstallmentCharges().catch((e) => console.error('[job:installmentCharges] erro:', e)),
    options,
  );

  console.log(
    `[jobs] agendados — tarefas: "${env.cronSupplierTasks}", ` +
      `parcelas: "${env.cronInstallments}" (${env.timezone})`,
  );
}

// Reexporta os runners para uso manual (testes / rota administrativa).
export { runSupplierTaskAlerts, runInstallmentCharges };
