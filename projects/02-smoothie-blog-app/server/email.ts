// Sends emails (sign-in links, receipts, replies, shipping notices) through Resend, if it's set up.
// RESEND_API_KEY and SJT_EMAIL_FROM (for example "SJT <hello@your-domain>") in the server settings.
// SJT_EMAIL_REPLY_TO (optional): where customers' replies go, if not the From address.
// Without them, nothing is sent; on your Mac the email is kept for reading in admin instead.

export type EmailEnv = { RESEND_API_KEY?: string; SJT_EMAIL_FROM?: string; SJT_EMAIL_REPLY_TO?: string };

export const emailConfigured = (env: EmailEnv) => Boolean(env.RESEND_API_KEY?.trim() && env.SJT_EMAIL_FROM?.trim());

export async function sendEmail(env: EmailEnv, to: string, subject: string, text: string) {
  if (!emailConfigured(env)) return false;
  try {
    const replyTo = env.SJT_EMAIL_REPLY_TO?.trim();
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY!.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.SJT_EMAIL_FROM!.trim(), to: [to], subject, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
