import prismaPkg from '@prisma/client';
// Support both ESM named exports and CommonJS default exports across Node 22 and Hostinger Passenger
const PrismaClientConstructor = prismaPkg.PrismaClient ||
    prismaPkg.default?.PrismaClient ||
    prismaPkg;
export const prisma = global.prisma ||
    new PrismaClientConstructor({
        log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
if (process.env.NODE_ENV !== 'production') {
    global.prisma = prisma;
}
export default prisma;
