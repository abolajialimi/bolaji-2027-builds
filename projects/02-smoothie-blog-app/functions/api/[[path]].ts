// Cloudflare Pages runs this for every /api/… address once the site is hosted there.
// The work is done in server/api.ts. Set the server settings (STRIPE_SECRET_KEY,
// SJT_ADMIN_EMAILS, RESEND_API_KEY, SJT_EMAIL_FROM) in the Pages project's settings as secrets.
//
// Not finished: accounts, orders and messages need a hosted database here. Until one is
// connected, those addresses answer "not set up" (see docs/ACCOUNTS-AND-ADMIN.md).

import { handleApi, type ApiEnv } from '../../server/api';

export async function onRequest({ request, env }: { request: Request; env: ApiEnv }) {
  return handleApi(request, { ...env, SJT_DEV_LOGIN_LINKS: undefined, SJT_PRACTICE_ORDERS: undefined });
}
