// Talking to the SJT server (server/api.ts) from the pages, plus who is signed in.

import { useSyncExternalStore } from 'react';

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: string; code?: string };

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method: options.method || (options.body === undefined ? 'GET' : 'POST'),
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: 'same-origin',
    });
    const data = await response.json().catch(() => ({})) as T & { error?: string; code?: string };
    if (!response.ok) return { ok: false, status: response.status, error: data.error || 'Something went wrong. Please try again.', code: data.code };
    return { ok: true, status: response.status, data };
  } catch {
    return { ok: false, status: 0, error: 'We couldn’t reach SJT. Check your connection and try again.' };
  }
}

export type SessionInfo = { loading: boolean; signedIn: boolean; email?: string; isAdmin?: boolean; isTeam?: boolean };

let session: SessionInfo = { loading: true, signedIn: false };
const listeners = new Set<() => void>();
let started = false;

export function refreshSession() {
  started = true;
  return api<{ signedIn: boolean; email?: string; isAdmin?: boolean; isTeam?: boolean }>('/api/auth/me').then((result) => {
    session = result.ok ? { loading: false, ...result.data } : { loading: false, signedIn: false };
    listeners.forEach((listener) => listener());
  });
}

export function useSession() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    if (!started) void refreshSession();
    return () => listeners.delete(listener);
  }, () => session);
}

export async function signOut() {
  await api('/api/auth/logout', { body: {} });
  await refreshSession();
}

// Counts a page view (page and referring site only; no cookies, nothing about the visitor).
export function countPageView(path: string) {
  if (path.startsWith('/admin')) return;
  fetch('/api/track', {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, ref: document.referrer || undefined }),
  }).catch(() => { /* counting is best-effort */ });
}
