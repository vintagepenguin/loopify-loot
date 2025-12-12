"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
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
//# sourceMappingURL=seed.js.map