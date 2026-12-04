import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    this.from = config.get<string>('MAIL_FROM') ?? 'Campus Events <no-reply@campus.edu>';

    if (!host) {
      this.logger.warn('SMTP_HOST is not set: emails will be skipped');
      this.transporter = null;
      return;
    }
    this.transporter = nodemailer.createTransport({
      host,
      port: Number(config.get<string>('SMTP_PORT') ?? 587),
      auth: {
        user: config.get<string>('SMTP_USER'),
        pass: config.get<string>('SMTP_PASS'),
      },
    });
  }

  async sendEventUpdated(to: string, eventTitle: string): Promise<void> {
    if (!this.transporter) return;
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: 'An administrator updated your event',
      text: `Your event "${eventTitle}" was updated by an administrator.`,
      html: `<p>Your event <strong>${escapeHtml(eventTitle)}</strong> was updated by an administrator.</p>`,
    });
  }
}