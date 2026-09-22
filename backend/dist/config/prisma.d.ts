import type { PrismaClient as PrismaClientType } from '@prisma/client';
declare global {
    var prisma: PrismaClientType | undefined;
}
export declare const prisma: PrismaClientType;
export default prisma;
