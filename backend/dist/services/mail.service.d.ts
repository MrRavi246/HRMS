import { type Transporter } from 'nodemailer';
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
    requireLive?: boolean;
}
export interface SendMailResult {
    messageId: string;
    status: 'sent' | 'dry_run' | 'disabled';
    accepted?: string[];
    error?: string;
    dryRunPaths?: {
        htmlPath: string;
        attachmentPaths: string[];
    };
}
export declare class MailService {
    private static transporter;
    /**
     * Initializes or reuses a single-connection Hostinger SMTP transport.
     * Pool is disabled / max 1 connection to respect CloudLinux LVE thread caps.
     */
    private static getTransporter;
    /**
     * Reset transporter (useful for testing or config updates)
     */
    static resetTransporter(): void;
    /**
     * Set custom transporter (for unit testing with stream / json transport)
     */
    static setCustomTransporter(custom: Transporter | null): void;
    /**
     * Verifies SMTP server connectivity and authentication with Hostinger.
     * Performs real TCP/TLS handshake and EHLO/AUTH verification without sending an email.
     */
    static verifyConnection(): Promise<{
        verified: boolean;
        message?: string;
        fault?: string;
        code?: string;
        details?: any;
        dryRun?: boolean;
    }>;
    /**
     * Sends an email, safely handling dry-run, disabled, and error modes.
     * Never prints credentials, full recipient lists at info level, or attachment content.
     */
    static sendMail(options: SendMailOptions): Promise<SendMailResult>;
}
