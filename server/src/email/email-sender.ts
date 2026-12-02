import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../config/env.js';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

/** Sends transactional email. Implementations: console (development) and SMTP (Mailpit, or a real provider). */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

type Logger = { info: (obj: object, msg: string) => void };

/** Writes emails to the log instead of sending them. Use only in development. */
export class ConsoleEmailSender implements EmailSender {
  constructor(private readonly logger: Logger) {}

  async send(message: EmailMessage): Promise<void> {
    this.logger.info({ to: message.to, subject: message.subject, body: message.text }, 'Email (console transport)');
  }
}

export class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;

  constructor(
    private readonly from: string,
    options: { host: string; port: number; user?: string; password?: string },
  ) {
    this.transporter = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: false,
      auth: options.user ? { user: options.user, pass: options.password ?? '' } : undefined,
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

export function createEmailSender(env: Env, logger: Logger): EmailSender {
  if (env.MAIL_TRANSPORT === 'smtp' && env.SMTP_HOST) {
    return new SmtpEmailSender(env.MAIL_FROM, {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
    });
  }
  return new ConsoleEmailSender(logger);
}
