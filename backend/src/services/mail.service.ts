import nodemailer, { type Transporter } from 'nodemailer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export interface MailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface SendMailOptions {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: MailAttachment[];
}

export interface SendMailResult {
  messageId: string;
  status: 'sent' | 'dry_run' | 'disabled';
  accepted?: string[];
  dryRunPaths?: { htmlPath: string; attachmentPaths: string[] };
}

export class MailService {
  private static transporter: Transporter | null = null;

  /**
   * Initializes or reuses a single-connection Hostinger SMTP transport.
   * Pool is disabled / max 1 connection to respect CloudLinux LVE thread caps.
   */
  private static getTransporter(): Transporter {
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
  static resetTransporter(): void {
    if (this.transporter) {
      try {
        this.transporter.close();
      } catch (_) {}
      this.transporter = null;
    }
  }

  /**
   * Set custom transporter (for unit testing with stream / json transport)
   */
  static setCustomTransporter(custom: Transporter | null): void {
    this.transporter = custom;
  }

  /**
   * Sends an email, safely handling dry-run, disabled, and error modes.
   * Never prints credentials, full recipient lists at info level, or attachment content.
   */
  static async sendMail(options: SendMailOptions): Promise<SendMailResult> {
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

      const attachmentPaths: string[] = [];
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

      return {
        messageId: fakeId,
        status: 'dry_run',
        accepted: toList,
        dryRunPaths: { htmlPath, attachmentPaths },
      };
    }

    // 2. Disabled mode: MAIL_ENABLED is false
    if (!env.MAIL_ENABLED && process.env.MAIL_ENABLED !== 'true') {
      logger.info(`[MailService] Mail is disabled (MAIL_ENABLED=false). Skipping dispatch of "${options.subject}"`);
      return {
        messageId: `<disabled-${Date.now()}@cmkhr.local>`,
        status: 'disabled',
        accepted: [],
      };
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
      accepted: Array.isArray(info.accepted) ? (info.accepted as string[]) : toList,
    };
  }
}
