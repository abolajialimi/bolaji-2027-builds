// The recipe editor's files on the live site: content/recipes in the GitHub repository, through
// GitHub's contents API. Each save is a commit; Cloudflare Pages then rebuilds the site.
//
// Server secrets: SJT_GITHUB_TOKEN (a fine-grained token for this one repository with
// "Contents: read and write"), SJT_GITHUB_REPO ("owner/name"), and optionally SJT_GITHUB_BRANCH
// (default main) and SJT_GITHUB_RECIPES_PATH (default projects/02-smoothie-blog-app/content/recipes).

import { FILE_NAME } from '../content/recipe-parse';
import { RecipeConflict, type RecipeSource } from './types';

export type GitHubEnv = { SJT_GITHUB_TOKEN?: string; SJT_GITHUB_REPO?: string; SJT_GITHUB_BRANCH?: string; SJT_GITHUB_RECIPES_PATH?: string };

const toBase64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
const fromBase64 = (data: string) => new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

export function recipeGitHub(env: GitHubEnv): RecipeSource | undefined {
  const token = env.SJT_GITHUB_TOKEN?.trim();
  const repo = env.SJT_GITHUB_REPO?.trim();
  if (!token || !repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return undefined;
  const branch = env.SJT_GITHUB_BRANCH?.trim() || 'main';
  const folder = (env.SJT_GITHUB_RECIPES_PATH?.trim() || 'projects/02-smoothie-blog-app/content/recipes').replace(/^\/+|\/+$/g, '');
  const call = (path: string, init?: RequestInit) => fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'sjt-admin', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  const fileUrl = (file: string) => {
    if (!FILE_NAME.test(file)) throw new Error('Bad recipe file name.');
    return `${folder}/${file}`;
  };
  const get = async (file: string) => {
    const response = await call(`${fileUrl(file)}?ref=${encodeURIComponent(branch)}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`GitHub answered ${response.status} reading ${file}.`);
    const data = await response.json() as { content: string; sha: string };
    return { file, source: fromBase64(data.content), sha: data.sha };
  };
  return {
    kind: `GitHub (${repo}, ${branch})`,
    live: true,
    async list() {
      const response = await call(`${folder}?ref=${encodeURIComponent(branch)}`);
      if (!response.ok) throw new Error(`GitHub answered ${response.status} listing recipes.`);
      const entries = (await response.json() as { name: string; type: string }[]).filter((item) => item.type === 'file' && FILE_NAME.test(item.name));
      const files = await Promise.all(entries.map((item) => get(item.name)));
      return files.filter((item): item is NonNullable<typeof item> => Boolean(item));
    },
    get,
    async put(file, source, { sha, create, message }) {
      if (!create && !sha) throw new RecipeConflict('Open the recipe again before saving.');
      const response = await call(fileUrl(file), { method: 'PUT', body: JSON.stringify({ message, content: toBase64(source), branch, ...(create ? {} : { sha }) }) });
      // 409: someone saved a newer version. 422 when creating: the file already exists.
      if (response.status === 409 || (create && response.status === 422)) throw new RecipeConflict(create ? 'A recipe file with that name already exists.' : 'This recipe was changed since you opened it. Open it again to see the latest version.');
      if (!response.ok) throw new Error(`GitHub answered ${response.status} saving ${file}.`);
      const data = await response.json() as { content?: { sha?: string } };
      return { sha: data.content?.sha };
    },
  };
}
