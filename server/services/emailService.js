"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
exports.passwordResetEmail = passwordResetEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../config/env");
let transporter = null;
function getTransporter() {
    if (!env_1.env.SMTP_HOST)
        return null;
    if (!transporter) {
        transporter = nodemailer_1.default.createTransport({
            host: env_1.env.SMTP_HOST,
            port: env_1.env.SMTP_PORT ?? 587,
            secure: (env_1.env.SMTP_PORT ?? 587) === 465,
            auth: env_1.env.SMTP_USER ? { user: env_1.env.SMTP_USER, pass: env_1.env.SMTP_PASS } : undefined,
        });
    }
    return transporter;
}
async function sendEmail(to, subject, html) {
    const t = getTransporter();
    if (!t) {
        if (env_1.env.NODE_ENV !== 'production')
            console.info(`[Dev email] To: ${to} | ${subject}`);
        return false;
    }
    try {
        await t.sendMail({ from: env_1.env.EMAIL_FROM, to, subject, html });
        return true;
    }
    catch (error) {
        console.error('[Email error]', error);
        return false;
    }
}
function passwordResetEmail(resetUrl) {
    return `<div style="font-family:Arial,sans-serif;color:#14382c;max-width:520px">
    <h2 style="color:#0f3d2e">Sridi Real Estate</h2>
    <p>You requested a password reset. Use the link below within 30 minutes:</p>
    <p><a href="${resetUrl}" style="display:inline-block;background:#0f3d2e;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px">Reset Password</a></p>
    <p style="font-size:12px;color:#666">If you did not request this, you can safely ignore this email.</p>
  </div>`;
}

