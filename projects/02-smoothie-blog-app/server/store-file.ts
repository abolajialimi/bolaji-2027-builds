// Local development store: everything in one JSON file, .data/sjt-dev.json (not committed).
// Fine for one person testing on a Mac; not for the live site.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Store } from './types';

type Data = Record<string, Record<string, unknown>>;

export function fileStore(path: string): Store {
  let data: Data | null = null;
  const load = (): Data => {
    if (data) return data;
    try { data = JSON.parse(readFileSync(path, 'utf8')) as Data; } catch { data = {}; }
    return data;
  };
  const save = () => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(data, null, 1));
    renameSync(`${path}.tmp`, path);
  };
  return {
    kind: 'Local file (.data/sjt-dev.json)',
    async get<T>(collection: string, id: string) { return load()[collection]?.[id] as T | undefined; },
    async put<T>(collection: string, id: string, value: T) { const all = load(); (all[collection] ??= {})[id] = value; save(); },
    async remove(collection: string, id: string) { const all = load(); if (all[collection]) { delete all[collection][id]; save(); } },
    async list<T>(collection: string) { return Object.values(load()[collection] || {}) as T[]; },
  };
}
