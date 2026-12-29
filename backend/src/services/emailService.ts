import nodemailer from 'nodemailer';
import { env } from '../config/env';

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: (env.SMTP_PORT ?? 587) === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    if (env.NODE_ENV !== 'production') console.info(`[Dev email] To: ${to} | ${subject}`);
    return false;
  }
  try {
    await t.sendMail({ from: env.EMAIL_FROM, to, subject, html });
    return true;
  } catch (error) {
    console.error('[Email error]', error);
    return false;
  }
}

export function passwordResetEmail(resetUrl: string): string {
  return `<div style="font-family:Arial,sans-serif;color:#14382c;max-width:520px">
    <h2 style="color:#0f3d2e">Sridi Real Estate</h2>
    <p>You requested a password reset. Use the link below within 30 minutes:</p>
    <p><a href="${resetUrl}" style="display:inline-block;background:#0f3d2e;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px">Reset Password</a></p>
    <p style="font-size:12px;color:#666">If you did not request this, you can safely ignore this email.</p>
  </div>`;
}
