import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Seed data will be added here as models are migrated from Rails
  console.log('Seeding database...');
  
  // Example: Create a test business profile
  // const businessProfile = await prisma.businessProfile.create({
  //   data: {
  //     uuid: 'test-uuid-123',
  //     userId: 'user-123',
  //   },
  // });
  
  console.log('Seeding completed');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
