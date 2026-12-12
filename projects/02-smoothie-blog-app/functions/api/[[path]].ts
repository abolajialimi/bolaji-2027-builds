// Cloudflare Pages runs this for every /api/… address once the site is hosted there.
// The work is done in server/api.ts. Set the server settings (STRIPE_SECRET_KEY,
// SJT_ADMIN_EMAILS, RESEND_API_KEY, SJT_EMAIL_FROM) in the Pages project's settings as secrets.
//
// Bindings (Pages → Settings → Bindings, or wrangler.toml): the D1 database SJT_DB holds
// accounts, orders, messages and the rest (table: migrations/0001_records.sql); the R2 bucket
// SJT_UPLOADS holds customers' design files. Without SJT_DB, those addresses answer "not set up".
// The recipe editor commits to GitHub when SJT_GITHUB_TOKEN and SJT_GITHUB_REPO are set.

import { handleApi, type ApiEnv } from '../../server/api';
import type { FileStore } from '../../server/types';
import { d1Store, type D1Database } from '../../server/store-d1';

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

export async function onRequest({ request, env }: { request: Request; env: ApiEnv & { SJT_UPLOADS?: R2Bucket; SJT_DB?: D1Database } }) {
  const files = env.SJT_UPLOADS ? r2Files(env.SJT_UPLOADS) : undefined;
  const store = env.SJT_DB ? d1Store(env.SJT_DB) : undefined;
  // Sign-in links on the page and practice orders are for this Mac only, never the live site.
  return handleApi(request, { ...env, SJT_DEV_LOGIN_LINKS: undefined, SJT_PRACTICE_ORDERS: undefined }, store, files);
}
