import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
export class MailService {
    static transporter = null;
    /**
     * Initializes or reuses a single-connection Hostinger SMTP transport.
     * Pool is disabled / max 1 connection to respect CloudLinux LVE thread caps.
     */
    static getTransporter() {
        if (this.transporter) {
            return this.transporter;
        }
        const host = env.SMTP_HOST || 'smtp.hostinger.com';
        const port = env.SMTP_PORT || 465;
        const secure = env.SMTP_SECURE !== false;
        const user = env.SMTP_USER;
        const pass = env.SMTP_PASS;
        this.transporter = nodemailer.createTransport({
            host,
            port,
            secure,
            auth: {
                user,
                pass,
            },
            pool: false, // Connection pooling OFF to avoid keeping idle TCP/OS threads open
            maxConnections: 1,
            connectionTimeout: 15000, // 15s connection timeout
            greetingTimeout: 15000,
            socketTimeout: 30000,
            tls: {
                rejectUnauthorized: true, // TLS certificate verification ON
            },
        });
        return this.transporter;
    }
    /**
     * Reset transporter (useful for testing or config updates)
     */
    static resetTransporter() {
        if (this.transporter) {
            try {
                this.transporter.close();
            }
            catch (_) { }
            this.transporter = null;
        }
    }
    /**
     * Set custom transporter (for unit testing with stream / json transport)
     */
    static setCustomTransporter(custom) {
        this.transporter = custom;
    }
    /**
     * Verifies SMTP server connectivity and authentication with Hostinger.
     * Performs real TCP/TLS handshake and EHLO/AUTH verification without sending an email.
     */
    static async verifyConnection() {
        const isMailEnabled = Boolean(env.MAIL_ENABLED || process.env.MAIL_ENABLED === 'true');
        const isDryRun = Boolean(env.MAIL_DRY_RUN || process.env.MAIL_DRY_RUN === 'true');
        const user = env.SMTP_USER?.trim() || '';
        const pass = env.SMTP_PASS?.trim() || '';
        const host = env.SMTP_HOST || 'smtp.hostinger.com';
        const port = env.SMTP_PORT || 465;
        if (!isMailEnabled) {
            return {
                verified: false,
                fault: 'MAIL_ENABLED is false in server environment. Set MAIL_ENABLED=true in backend/.env to enable email transmissions.',
                code: 'MAIL_DISABLED',
            };
        }
        if (!user) {
            return {
                verified: false,
                fault: 'SMTP_USER is not configured in backend/.env. Please specify your Hostinger email (e.g. attendance@cmkhr.com).',
                code: 'MISSING_SMTP_USER',
            };
        }
        if (!pass) {
            return {
                verified: false,
                fault: 'SMTP_PASS is not configured in backend/.env. Please specify your Hostinger email password.',
                code: 'MISSING_SMTP_PASS',
            };
        }
        if (isDryRun) {
            return {
                verified: true,
                dryRun: true,
                message: 'MAIL_DRY_RUN=true is enabled. SMTP credentials are provided, but outgoing emails will be saved locally to /tmp/cmk-mail-dry-run without network dispatch.',
            };
        }
        try {
            const transporter = this.getTransporter();
            await transporter.verify();
            return {
                verified: true,
                message: `SMTP connection and authentication verified successfully with ${host}:${port}. Server accepted credentials.`,
            };
        }
        catch (err) {
            const faultMsg = err.message || 'SMTP handshake failed';
            logger.error(`[MailService] SMTP verification failed: ${faultMsg}`);
            return {
                verified: false,
                fault: faultMsg,
                code: err.code || 'SMTP_HANDSHAKE_ERROR',
                details: {
                    response: err.response,
                    responseCode: err.responseCode,
                    command: err.command,
                },
            };
        }
    }
    /**
     * Sends an email, safely handling dry-run, disabled, and error modes.
     * Never prints credentials, full recipient lists at info level, or attachment content.
     */
    static async sendMail(options) {
        const toList = Array.isArray(options.to) ? options.to : [options.to];
        const ccList = options.cc ? (Array.isArray(options.cc) ? options.cc : [options.cc]) : [];
        // 1. Dry-run mode: save artifacts locally without network dispatch
        if (env.MAIL_DRY_RUN || process.env.MAIL_DRY_RUN === 'true') {
            const dryRunDir = path.join(os.tmpdir(), 'cmk-mail-dry-run');
            if (!fs.existsSync(dryRunDir)) {
                fs.mkdirSync(dryRunDir, { recursive: true });
            }
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const htmlFilename = `email_${timestamp}.html`;
            const htmlPath = path.join(dryRunDir, htmlFilename);
            fs.writeFileSync(htmlPath, options.html, 'utf8');
            const attachmentPaths = [];
            if (options.attachments && options.attachments.length > 0) {
                for (const att of options.attachments) {
                    const safeName = att.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
                    const attPath = path.join(dryRunDir, `${timestamp}_${safeName}`);
                    fs.writeFileSync(attPath, att.content);
                    attachmentPaths.push(attPath);
                }
            }
            const fakeId = `<dry-run-${timestamp}@cmkhr.local>`;
            logger.info(`[MailService] DRY-RUN: Simulated send of "${options.subject}" to ${toList.length} recipient(s). Saved HTML to: ${htmlPath}`);
            if (options.requireLive) {
                throw new Error(`Email was not sent over the network because MAIL_DRY_RUN=true is enabled. The email HTML and Excel file were written locally to: ${htmlPath}`);
            }
            return {
                messageId: fakeId,
                status: 'dry_run',
                accepted: toList,
                dryRunPaths: { htmlPath, attachmentPaths },
            };
        }
        // 2. Disabled mode: MAIL_ENABLED is false
        if (!env.MAIL_ENABLED && process.env.MAIL_ENABLED !== 'true') {
            const disabledMsg = 'Mail sending is disabled (MAIL_ENABLED=false in server environment). Set MAIL_ENABLED=true in backend/.env to allow outgoing emails.';
            logger.warn(`[MailService] ${disabledMsg} Skipping dispatch of "${options.subject}"`);
            if (options.requireLive) {
                throw new Error(disabledMsg);
            }
            return {
                messageId: `<disabled-${Date.now()}@cmkhr.local>`,
                status: 'disabled',
                error: disabledMsg,
                accepted: [],
            };
        }
        // Validate credentials before live dispatch
        if (!env.SMTP_USER || !env.SMTP_PASS) {
            const credsMsg = 'SMTP_USER or SMTP_PASS is missing in server environment variables. Please configure your Hostinger email credentials in backend/.env.';
            logger.error(`[MailService] ${credsMsg}`);
            throw new Error(credsMsg);
        }
        // 3. Live SMTP dispatch
        const transporter = this.getTransporter();
        const mailFrom = env.MAIL_FROM || 'CMK Attendance <attendance@cmkhr.com>';
        const mailReplyTo = options.replyTo || env.MAIL_REPLY_TO || 'hr@cmkindia.com';
        const info = await transporter.sendMail({
            from: mailFrom,
            to: toList,
            cc: ccList.length > 0 ? ccList : undefined,
            bcc: options.bcc,
            replyTo: mailReplyTo,
            subject: options.subject,
            text: options.text,
            html: options.html,
            attachments: options.attachments?.map((att) => ({
                filename: att.filename,
                content: att.content,
                contentType: att.contentType,
            })),
        });
        logger.info(`[MailService] Email sent successfully. MessageId: ${info.messageId}, Subject: "${options.subject}"`);
        return {
            messageId: info.messageId || `<sent-${Date.now()}@cmkhr.local>`,
            status: 'sent',
            accepted: Array.isArray(info.accepted) ? info.accepted : toList,
        };
    }
}
