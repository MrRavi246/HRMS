import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import type { PrismaClient as PrismaClientType } from '../../prisma/generated/client/index.js';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

let PrismaClientConstructor: any;

const candidatePaths = [
  path.resolve(__dirname, '../../prisma/generated/client/index.js'),
  path.resolve(__dirname, '../../../prisma/generated/client/index.js'),
  path.resolve(process.cwd(), 'prisma/generated/client/index.js'),
  path.resolve(process.cwd(), 'backend/prisma/generated/client/index.js'),
];

let loaded = false;
for (const candPath of candidatePaths) {
  try {
    const generatedPkg = require(candPath);
    PrismaClientConstructor = generatedPkg.PrismaClient || generatedPkg.default?.PrismaClient || generatedPkg;
    if (PrismaClientConstructor) {
      loaded = true;
      break;
    }
  } catch (err: any) {
    if (err.code !== 'MODULE_NOT_FOUND') {
      console.error(`[Prisma] Warning: Error evaluating generated client at ${candPath}:`, err.message || err);
    }
  }
}

if (!loaded) {
  try {
    const prismaPkg = require('@prisma/client');
    PrismaClientConstructor = prismaPkg.PrismaClient || prismaPkg.default?.PrismaClient || prismaPkg;
  } catch (err: any) {
    console.error('[Prisma] Fatal: Could not load Prisma Client from generated paths or @prisma/client:', err.message || err);
    throw err;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClientType | undefined;
}

function resolveDatabaseUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl;
  try {
    const hasQuery = rawUrl.includes('?');
    const hasLimit = /[?&]connection_limit=/i.test(rawUrl);
    const hasTimeout = /[?&]pool_timeout=/i.test(rawUrl);
    if (hasLimit && hasTimeout) return rawUrl;
    const params: string[] = [];
    if (!hasLimit) params.push('connection_limit=5');
    if (!hasTimeout) params.push('pool_timeout=15');
    return `${rawUrl}${hasQuery ? '&' : '?'}${params.join('&')}`;
  } catch {
    return rawUrl;
  }
}

export const prisma: PrismaClientType =
  global.prisma ||
  new PrismaClientConstructor({
    // Use the validated/defaulted URL from env.ts rather than relying on the raw
    // process.env, which may be unset when a backend/.env is not present. This keeps
    // the datasource in sync with env.ts and avoids "Environment variable not found".
    datasources: { db: { url: resolveDatabaseUrl(env.DATABASE_URL) } },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

export default prisma;



