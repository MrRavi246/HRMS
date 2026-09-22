import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
function findSchemaPath() {
    const candidates = [
        path.resolve(process.cwd(), 'prisma/schema.prisma'),
        path.resolve(process.cwd(), 'backend/prisma/schema.prisma'),
        path.resolve(__dirname, '../../prisma/schema.prisma'),
        path.resolve(__dirname, '../prisma/schema.prisma'),
        path.resolve(__dirname, '../../../prisma/schema.prisma'),
    ];
    for (const candidate of candidates) {
        if (fs.existsSync(candidate))
            return candidate;
    }
    return 'prisma/schema.prisma';
}
function getPrismaBin() {
    const localBins = [
        path.resolve(process.cwd(), 'node_modules/prisma/build/index.js'),
        path.resolve(process.cwd(), 'backend/node_modules/prisma/build/index.js'),
        path.resolve(__dirname, '../../node_modules/prisma/build/index.js'),
        path.resolve(__dirname, '../../../node_modules/prisma/build/index.js'),
    ];
    for (const bin of localBins) {
        if (fs.existsSync(bin))
            return bin;
    }
    return null;
}
function ensurePrismaGenerated() {
    try {
        require.resolve('.prisma/client/default');
    }
    catch {
        console.warn('⚠️ [Prisma] .prisma/client not found. Self-generating client on host...');
        try {
            const schema = findSchemaPath();
            const prismaScript = getPrismaBin();
            const nodeExec = process.execPath;
            const nodeDir = path.dirname(nodeExec);
            // Prepend Node's actual directory to PATH so child processes spawned by Prisma CLI can find node
            const updatedPath = nodeDir ? `${nodeDir}:${process.env.PATH || ''}` : process.env.PATH;
            const cmd = prismaScript
                ? `"${nodeExec}" "${prismaScript}" generate --schema="${schema}"`
                : `npx prisma generate --schema="${schema}"`;
            console.log(`⚡ [Prisma] Running: ${cmd}`);
            const result = execSync(cmd, {
                encoding: 'utf8',
                env: {
                    ...process.env,
                    PATH: updatedPath,
                    DATABASE_URL: process.env.DATABASE_URL || 'mysql://root:@localhost:3306/cmk_hrms',
                },
            });
            console.log('✅ [Prisma] Client successfully generated on host:\n', result);
        }
        catch (err) {
            console.error('❌ [Prisma] Failed to auto-generate client on host:', err.message);
            if (err.stdout)
                console.error('Prisma stdout:', err.stdout.toString());
            if (err.stderr)
                console.error('Prisma stderr:', err.stderr.toString());
        }
    }
}
// Ensure .prisma/client is present before loading @prisma/client
ensurePrismaGenerated();
// Load client via require to avoid Node 22 ESM named export lexer failures under Phusion Passenger
const prismaPkg = require('@prisma/client');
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
