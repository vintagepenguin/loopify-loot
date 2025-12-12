import { PrismaClient } from '@prisma/client';

/**
 * Shared Prisma client instance for workers
 * Workers run in a separate process and need their own Prisma connection
 */
export const prisma = new PrismaClient();

// Handle graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

