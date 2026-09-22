import prismaPkg from '@prisma/client';
import type { PrismaClient as PrismaClientType } from '@prisma/client';

// Support both ESM named exports and CommonJS default exports across Node 22 and Hostinger Passenger
const PrismaClientConstructor =
  prismaPkg.PrismaClient ||
  (prismaPkg as any).default?.PrismaClient ||
  (prismaPkg as any);

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClientType | undefined;
}

export const prisma: PrismaClientType =
  global.prisma ||
  new PrismaClientConstructor({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

export default prisma;

