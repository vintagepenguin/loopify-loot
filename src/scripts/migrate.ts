import { execSync } from 'child_process';
import { logger } from '../utils/logger';

async function migrate() {
  try {
    logger.info('Running Prisma migrations...');
    execSync('npx prisma migrate deploy', { stdio: 'inherit' });
    logger.info('Migrations completed successfully');
  } catch (error) {
    logger.error({ error }, 'Migration failed');
    process.exit(1);
  }
}

migrate();
