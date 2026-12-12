// Local development store: everything in one JSON file, .data/sjt-dev.json (not committed).
// Fine for one person testing on a Mac; not for the live site.

import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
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
    // Own keys only, so an id like "__proto__" can't reach built-in object properties.
    async get<T>(collection: string, id: string) { const items = load()[collection]; return (items && Object.prototype.hasOwnProperty.call(items, id) ? items[id] : undefined) as T | undefined; },
    async put<T>(collection: string, id: string, value: T) { if (id === '__proto__') throw new Error('Bad id'); const all = load(); (all[collection] ??= {})[id] = value; save(); },
    async remove(collection: string, id: string) { const all = load(); if (all[collection]) { delete all[collection][id]; save(); } },
    async list<T>(collection: string) { return Object.values(load()[collection] || {}) as T[]; },
    async entries<T>(collection: string) { return Object.entries(load()[collection] || {}) as [string, T][]; },
    // One process, no awaits between read and write: already a single step.
    async update<T>(collection: string, id: string, change: (current: T | undefined) => T | undefined) {
      if (id === '__proto__') throw new Error('Bad id');
      const all = load();
      const items = all[collection];
      const next = change((items && Object.prototype.hasOwnProperty.call(items, id) ? items[id] : undefined) as T | undefined);
      if (next === undefined) return undefined;
      (all[collection] ??= {})[id] = next;
      save();
      return next;
    },
  };
}

// Uploaded files on your Mac: .data/uploads/<id> (not committed).
export function localFiles(folder: string): import('./types').FileStore {
  const pathFor = (id: string) => `${folder}/${id.replace(/[^A-Za-z0-9_-]/g, '')}`;
  return {
    kind: 'Local folder (.data/uploads)',
    async put(id, data, type) {
      mkdirSync(folder, { recursive: true });
      writeFileSync(pathFor(id), data);
      writeFileSync(`${pathFor(id)}.type`, type);
    },
    async get(id) {
      try { return { data: new Uint8Array(readFileSync(pathFor(id))), type: readFileSync(`${pathFor(id)}.type`, 'utf8') }; } catch { return undefined; }
    },
    async remove(id) {
      for (const path of [pathFor(id), `${pathFor(id)}.type`]) { try { unlinkSync(path); } catch { /* already gone */ } }
    },
  };
}
