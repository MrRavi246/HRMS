import type { PrismaClient as PrismaClientType } from '../../prisma/generated/client/index.js';
declare global {
    var prisma: PrismaClientType | undefined;
}
export declare const prisma: PrismaClientType;
export default prisma;
