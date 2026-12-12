// Cloudflare Pages runs this for every /api/… address once the site is hosted there.
// The work is done in server/api.ts. Set the server settings (STRIPE_SECRET_KEY,
// SJT_ADMIN_EMAILS, RESEND_API_KEY, SJT_EMAIL_FROM) in the Pages project's settings as secrets.
//
// Not finished: accounts, orders and messages need a hosted database here. Until one is
// connected, those addresses answer "not set up" (see docs/ACCOUNTS-AND-ADMIN.md).
// Customers' design files go to an R2 bucket bound as SJT_UPLOADS (Pages → Settings → Bindings).

import { handleApi, type ApiEnv } from '../../server/api';
import type { FileStore } from '../../server/types';

// The parts of Cloudflare's R2 bucket that SJT uses.
type R2Bucket = {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string): Promise<void>;
};

function r2Files(bucket: R2Bucket): FileStore {
  return {
    kind: 'Cloudflare R2',
    async put(id, data, type) { await bucket.put(`uploads/${id}`, data, { httpMetadata: { contentType: type } }); },
    async get(id) {
      const object = await bucket.get(`uploads/${id}`);
      return object ? { data: new Uint8Array(await object.arrayBuffer()), type: object.httpMetadata?.contentType || 'application/octet-stream' } : undefined;
    },
    async remove(id) { await bucket.delete(`uploads/${id}`); },
  };
}

export async function onRequest({ request, env }: { request: Request; env: ApiEnv & { SJT_UPLOADS?: R2Bucket } }) {
  const files = env.SJT_UPLOADS ? r2Files(env.SJT_UPLOADS) : undefined;
  return handleApi(request, { ...env, SJT_DEV_LOGIN_LINKS: undefined, SJT_PRACTICE_ORDERS: undefined }, undefined, files);
}
