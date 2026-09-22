import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import type { PrismaClient as PrismaClientType } from '../../prisma/generated/client/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

let PrismaClientConstructor: any;

try {
  const generatedPath = path.resolve(__dirname, '../../prisma/generated/client/index.js');
  const generatedPkg = require(generatedPath);
  PrismaClientConstructor = generatedPkg.PrismaClient || generatedPkg.default?.PrismaClient || generatedPkg;
} catch {
  const prismaPkg = require('@prisma/client');
  PrismaClientConstructor = prismaPkg.PrismaClient || prismaPkg.default?.PrismaClient || prismaPkg;
}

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



