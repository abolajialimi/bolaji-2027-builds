// Sends emails (sign-in links, shipping notices) through Resend, if it's set up.
// RESEND_API_KEY and SJT_EMAIL_FROM (for example "SJT <hello@your-domain>") in the server settings.
// Without them, nothing is sent; on your Mac the sign-in link shows on the page instead.

export type EmailEnv = { RESEND_API_KEY?: string; SJT_EMAIL_FROM?: string };

export const emailConfigured = (env: EmailEnv) => Boolean(env.RESEND_API_KEY?.trim() && env.SJT_EMAIL_FROM?.trim());

export async function sendEmail(env: EmailEnv, to: string, subject: string, text: string) {
  if (!emailConfigured(env)) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY!.trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.SJT_EMAIL_FROM!.trim(), to: [to], subject, text }),
  });
  return response.ok;
}
