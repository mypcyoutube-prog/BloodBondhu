import nodemailer from 'nodemailer';
import { getSetting } from '../modules/settings/settings.service';
import { AppError } from './AppError';

/*
 * Minimal SMTP mailer driven by the admin-panel settings (Settings > email).
 * Used for the email OTP channel (password reset, 2FA) and the test email.
 */
async function transport() {
  const [host, port, user, pass] = await Promise.all([
    getSetting('smtp_host'),
    getSetting('smtp_port'),
    getSetting('smtp_user'),
    getSetting('smtp_pass')
  ]);
  if (!host) {
    throw new AppError(503, 'email_not_configured', 'Email service is not configured');
  }
  return nodemailer.createTransport({
    host,
    port: Number(port) || 587,
    secure: Number(port) === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000
  });
}

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const [from, transporter] = await Promise.all([getSetting('email_from'), transport()]);
  try {
    await transporter.sendMail({ from: from || host2From(), to, subject, text });
  } catch {
    throw new AppError(502, 'email_send_failed', 'Failed to send the email');
  }
}

function host2From(): string {
  return 'BloodBD <no-reply@bloodbd.local>';
}

export async function sendTestEmail(to: string): Promise<{ sent: true }> {
  await sendMail(to, 'BloodBD test email', 'BloodBD test email - SMTP settings are working.');
  return { sent: true };
}
