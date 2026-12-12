// The recipe editor's files on this Mac: content/recipes itself (npm run dev only). Vite sees
// the change and reloads the blog straight away.

import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FILE_NAME } from '../content/recipe-parse';
import { RecipeConflict, type RecipeSource } from './types';

export function recipeFolder(dir: string): RecipeSource {
  const path = (file: string) => {
    if (!FILE_NAME.test(file)) throw new Error('Bad recipe file name.');
    return join(dir, file);
  };
  return {
    kind: 'This Mac’s files (content/recipes)',
    live: false,
    async list() {
      return readdirSync(dir).filter((file) => FILE_NAME.test(file)).map((file) => ({ file, source: readFileSync(join(dir, file), 'utf8') }));
    },
    async get(file) {
      const full = path(file);
      return existsSync(full) ? { file, source: readFileSync(full, 'utf8') } : undefined;
    },
    async put(file, source, { create }) {
      const full = path(file);
      if (create && existsSync(full)) throw new RecipeConflict('A recipe file with that name already exists.');
      if (!create && !existsSync(full)) throw new RecipeConflict('That recipe file no longer exists.');
      // Write next to it, then swap in, so the blog never reads a half-written file.
      writeFileSync(`${full}.tmp`, source);
      renameSync(`${full}.tmp`, full);
      return {};
    },
  };
}
