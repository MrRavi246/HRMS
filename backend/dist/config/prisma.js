import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
let PrismaClientConstructor;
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
    }
    catch (err) {
        if (err.code !== 'MODULE_NOT_FOUND') {
            console.error(`[Prisma] Warning: Error evaluating generated client at ${candPath}:`, err.message || err);
        }
    }
}
if (!loaded) {
    try {
        const prismaPkg = require('@prisma/client');
        PrismaClientConstructor = prismaPkg.PrismaClient || prismaPkg.default?.PrismaClient || prismaPkg;
    }
    catch (err) {
        console.error('[Prisma] Fatal: Could not load Prisma Client from generated paths or @prisma/client:', err.message || err);
        throw err;
    }
}
export const prisma = global.prisma ||
    new PrismaClientConstructor({
        log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
if (process.env.NODE_ENV !== 'production') {
    global.prisma = prisma;
}
export default prisma;
