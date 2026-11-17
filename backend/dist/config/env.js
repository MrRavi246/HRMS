import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Load .env from multiple candidate paths to ensure it works in root or backend execution
const candidateEnvPaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend', '.env'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../.env'),
    path.resolve(__dirname, '.env'),
];
for (const p of candidateEnvPaths) {
    if (fs.existsSync(p)) {
        dotenv.config({ path: p });
        break;
    }
}
const envSchema = z.object({
    // Hostinger Passenger may pass a Unix socket path string; standalone Node uses a port number
    PORT: z
        .union([z.string(), z.number()])
        .default('5001')
        .transform((val) => {
        if (typeof val === 'number')
            return val;
        const num = parseInt(val, 10);
        return isNaN(num) ? val : num;
    }),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
    DATABASE_URL: z
        .string()
        .default('mysql://root:@localhost:3306/cmk_hrms'),
    JWT_SECRET: z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters long for security.'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    CORS_ORIGIN: z.string().default('https://cmkhr.com,https://www.cmkhr.com'),
    ALLOW_DEMO_AUTH: z
        .union([z.string(), z.boolean()])
        .optional()
        .default('false')
        .transform((val) => val === true || val === 'true'),
    STORAGE_PATH: z.string().default('./uploads'),
    // Mailer & Automated Daily Attendance Reporting
    MAIL_ENABLED: z
        .union([z.string(), z.boolean()])
        .optional()
        .default('false')
        .transform((val) => val === true || val === 'true'),
    MAIL_DRY_RUN: z
        .union([z.string(), z.boolean()])
        .optional()
        .default('false')
        .transform((val) => val === true || val === 'true'),
    SMTP_HOST: z.string().optional().default('smtp.hostinger.com'),
    SMTP_PORT: z
        .union([z.string(), z.number()])
        .optional()
        .default('465')
        .transform((val) => Number(val) || 465),
    SMTP_SECURE: z
        .union([z.string(), z.boolean()])
        .optional()
        .default('true')
        .transform((val) => val === true || val === 'true'),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    MAIL_FROM: z.string().optional().default('CMK Attendance <attendance@cmkhr.com>'),
    MAIL_REPLY_TO: z.string().optional().default('hr@cmkindia.com'),
    CRON_SECRET: z.string().optional().default(''),
    APP_URL: z.string().optional().default('https://cmkhr.com'),
});
const parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
    const errorMsg = `FATAL: Environment validation failed: ${JSON.stringify(parsedEnv.error.format())}`;
    if (process.env.NODE_ENV === 'production') {
        throw new Error(errorMsg);
    }
    else {
        console.warn('⚠️ Environment validation warning:', parsedEnv.error.format());
    }
}
export const env = parsedEnv.success
    ? parsedEnv.data
    : {
        PORT: process.env.PORT
            ? (!isNaN(Number(process.env.PORT)) ? Number(process.env.PORT) : process.env.PORT)
            : 5001,
        NODE_ENV: process.env.NODE_ENV || 'development',
        DATABASE_URL: process.env.DATABASE_URL || 'mysql://root:@localhost:3306/cmk_hrms',
        JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_key_needs_32_characters_minimum_length_strictly!',
        JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
        CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
        ALLOW_DEMO_AUTH: false,
        STORAGE_PATH: process.env.STORAGE_PATH || './uploads',
        MAIL_ENABLED: process.env.MAIL_ENABLED === 'true',
        MAIL_DRY_RUN: process.env.MAIL_DRY_RUN === 'true',
        SMTP_HOST: process.env.SMTP_HOST || 'smtp.hostinger.com',
        SMTP_PORT: Number(process.env.SMTP_PORT) || 465,
        SMTP_SECURE: process.env.SMTP_SECURE !== 'false',
        SMTP_USER: process.env.SMTP_USER || '',
        SMTP_PASS: process.env.SMTP_PASS || '',
        MAIL_FROM: process.env.MAIL_FROM || 'CMK Attendance <attendance@cmkhr.com>',
        MAIL_REPLY_TO: process.env.MAIL_REPLY_TO || 'hr@cmkindia.com',
        CRON_SECRET: process.env.CRON_SECRET || '',
        APP_URL: process.env.APP_URL || 'https://cmkhr.com',
    };
if (env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('FATAL SECURITY ERROR: JWT_SECRET must be explicitly configured with at least 32 characters in production.');
}
