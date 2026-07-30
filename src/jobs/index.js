import cron from 'node-cron';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { revokedTokenRepository } from '../repositories/revokedToken.repository.js';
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
    () =>
      runSupplierTaskAlerts().catch((e) => logger.error({ err: e }, 'job:supplierTaskAlerts falhou')),
    options,
  );

  cron.schedule(
    env.cronInstallments,
    async () => {
      try {
        await runInstallmentCharges();
        // Reaproveita este agendamento diário para descartar tokens de
        // logout já expirados — evita crescer a tabela indefinidamente.
        const { count } = await revokedTokenRepository.cleanupExpired();
        if (count > 0) logger.info({ count }, 'tokens revogados expirados removidos');
      } catch (e) {
        logger.error({ err: e }, 'job:installmentCharges falhou');
      }
    },
    options,
  );

  logger.info(
    { supplierTasks: env.cronSupplierTasks, installments: env.cronInstallments, timezone: env.timezone },
    'jobs agendados',
  );
}

// Reexporta os runners para uso manual (testes / rota administrativa).
export { runSupplierTaskAlerts, runInstallmentCharges };
