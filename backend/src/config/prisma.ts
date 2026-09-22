import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import type { PrismaClient as PrismaClientType } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

function findSchemaPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'prisma/schema.prisma'),
    path.resolve(process.cwd(), 'backend/prisma/schema.prisma'),
    path.resolve(__dirname, '../../prisma/schema.prisma'),
    path.resolve(__dirname, '../prisma/schema.prisma'),
    path.resolve(__dirname, '../../../prisma/schema.prisma'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'prisma/schema.prisma';
}

function getPrismaBin(): string {
  const localBins = [
    path.resolve(process.cwd(), 'node_modules/prisma/build/index.js'),
    path.resolve(process.cwd(), 'backend/node_modules/prisma/build/index.js'),
    path.resolve(__dirname, '../../node_modules/prisma/build/index.js'),
    path.resolve(__dirname, '../../../node_modules/prisma/build/index.js'),
  ];
  for (const bin of localBins) {
    if (fs.existsSync(bin)) return `node "${bin}"`;
  }
  return 'npx prisma';
}

function ensurePrismaGenerated(): void {
  try {
    require.resolve('.prisma/client/default');
  } catch {
    console.warn('⚠️ [Prisma] .prisma/client not found. Self-generating client on host...');
    try {
      const schema = findSchemaPath();
      const bin = getPrismaBin();
      execSync(`${bin} generate --schema="${schema}"`, {
        stdio: 'inherit',
        env: process.env,
      });
      console.log('✅ [Prisma] Client successfully generated on host.');
    } catch (err) {
      console.error('❌ [Prisma] Failed to auto-generate client on host:', err);
    }
  }
}

// Ensure .prisma/client is present before loading @prisma/client
ensurePrismaGenerated();

// Load client via require to avoid Node 22 ESM named export lexer failures under Phusion Passenger
const prismaPkg = require('@prisma/client');
const PrismaClientConstructor =
  prismaPkg.PrismaClient ||
  prismaPkg.default?.PrismaClient ||
  prismaPkg;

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


