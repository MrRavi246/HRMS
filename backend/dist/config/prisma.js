import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
let PrismaClientConstructor;
try {
    const generatedPath = path.resolve(__dirname, '../../prisma/generated/client/index.js');
    const generatedPkg = require(generatedPath);
    PrismaClientConstructor = generatedPkg.PrismaClient || generatedPkg.default?.PrismaClient || generatedPkg;
}
catch {
    const prismaPkg = require('@prisma/client');
    PrismaClientConstructor = prismaPkg.PrismaClient || prismaPkg.default?.PrismaClient || prismaPkg;
}
export const prisma = global.prisma ||
    new PrismaClientConstructor({
        log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
if (process.env.NODE_ENV !== 'production') {
    global.prisma = prisma;
}
export default prisma;
