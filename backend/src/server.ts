import 'dotenv/config';
import { env } from './config/env';
import { logger } from './config/logger';
import { testConnection } from './config/db';
import { buildApp } from './app';
import { startEscalationJob } from './modules/requests/escalation.job';
import { startReminderJobs } from './modules/jobs/reminders';
import { startDeletionFinalizer } from './modules/users/deletion.job';

async function main(): Promise<void> {
  await testConnection();
  logger.info('Database connection OK');

  const app = buildApp();
  startEscalationJob();
  startReminderJobs();
  startDeletionFinalizer();
  app.listen(env.PORT, () => {
    logger.info(`BloodBD API listening on :${env.PORT} (${env.NODE_ENV})`);
    if (env.DEV_AUTH_BYPASS === 'true') {
      logger.warn('DEV_AUTH_BYPASS is ON: /auth/dev-login is available (development only)');
    }
  });
}

main().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
