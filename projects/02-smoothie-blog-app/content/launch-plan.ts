// The launch board in admin: milestones (phases) and the starting punch list. The server adds
// these tasks the first time the board opens; after that the board is edited in admin, so
// changing this file doesn't change tasks already on the board. Browser-safe.

export const TASK_STATUSES = [
  ['todo', 'Not started'], ['doing', 'In progress'], ['blocked', 'Blocked'], ['done', 'Done'],
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number][0];

export const MILESTONES = [
  { id: 'built', name: 'Built so far', goal: 'Blog, Nearby, shop, accounts and admin working on the Mac.' },
  { id: 'p1', name: 'Phase 1 · Cloudflare setup', goal: 'The site, database and file storage exist in your Cloudflare account.' },
  { id: 'p2', name: 'Phase 2 · Database', goal: 'Shop data can live in Cloudflare D1, tested locally.' },
  { id: 'p3', name: 'Phase 3 · Services', goal: 'Email, payments, settings and abuse protection connected.' },
  { id: 'p4', name: 'Phase 4 · Preview and launch', goal: 'Reviewed on a private preview site, then opened to customers.' },
  { id: 'p5', name: 'Phase 5 · Desktop and phone apps', goal: 'Installable on computers and phones; server ready for the 2027 phone app.' },
] as const;
export type MilestoneId = (typeof MILESTONES)[number]['id'];

export const OWNER_SUGGESTIONS = ['You', 'Claude', 'Intern', 'Unassigned'];

export type Task = {
  id: string;
  title: string;
  milestone: MilestoneId;
  status: TaskStatus;
  owner: string;
  launchBlocker: boolean;  // the site can't go live until it's done
  priority: 'high' | 'normal';
  waitingOn?: string;      // what it's waiting for, when blocked
  notes?: string;
  order: number;           // position in its column
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
};

type Seed = [id: string, milestone: MilestoneId, status: TaskStatus, owner: string, title: string, extra?: { blocker?: boolean; high?: boolean; waitingOn?: string; notes?: string }];

const SEED: Seed[] = [
  ['built-blog', 'built', 'done', 'Claude', 'Blog: recipes, search, filters, kitchen mode, shopping list'],
  ['built-nearby', 'built', 'done', 'Claude', 'Nearby: map, opening hours, shareable searches'],
  ['built-shop', 'built', 'done', 'Claude', 'Shop: 16 products, 3D design studio, gift set, bag and checkout'],
  ['built-accounts', 'built', 'done', 'Claude', 'Accounts with email-link sign-in, order tracking, messages'],
  ['built-admin', 'built', 'done', 'Claude', 'Admin: orders, refunds, inbox replies, customers, emails, activity'],
  ['built-stock', 'built', 'done', 'Claude', 'Stock counts and recipe editor in admin'],

  ['p1-account', 'p1', 'todo', 'You', 'Create a Cloudflare account and a Pages project connected to GitHub', { blocker: true, high: true, notes: 'Root directory projects/02-smoothie-blog-app, build npm run build, output dist. Steps: docs/DATABASE.md.' }],
  ['p1-login', 'p1', 'todo', 'You', 'Sign wrangler in on the Mac (npx wrangler login)', { blocker: true }],
  ['p1-d1', 'p1', 'todo', 'You', 'Create the D1 database and paste its id into wrangler.toml', { blocker: true, notes: 'npx wrangler d1 create sjt, then npm run db:migrate:remote.' }],
  ['p1-r2', 'p1', 'todo', 'You', 'Create the R2 bucket for design files (sjt-uploads)', { blocker: true }],
  ['p1-admin', 'p1', 'todo', 'You', 'Add SJT_ADMIN_EMAILS in the Pages project settings', { blocker: true }],

  ['p2-store', 'p2', 'done', 'Claude', 'D1 storage layer and table'],
  ['p2-safe', 'p2', 'done', 'Claude', 'Safe saves when requests arrive together (stock, receipts, page views)'],
  ['p2-test', 'p2', 'done', 'Claude', 'Test on a local D1 and Cloudflare’s local server'],

  ['p3-domain', 'p3', 'todo', 'You', 'Choose and buy the domain; set SJT_SITE_URL', { blocker: true, high: true, notes: 'Needed for email, canonical links and the sitemap.' }],
  ['p3-email', 'p3', 'blocked', 'You', 'Resend account: verify the domain, set RESEND_API_KEY and SJT_EMAIL_FROM', { blocker: true, high: true, waitingOn: 'The domain', notes: 'Without it nobody can sign in on the live site.' }],
  ['p3-stripe', 'p3', 'todo', 'You', 'Stripe account in test mode: add the test keys', { blocker: true, notes: 'Secret key as a server secret, publishable key as VITE_STRIPE_PUBLISHABLE_KEY. Never live keys yet.' }],
  ['p3-webhook', 'p3', 'blocked', 'Claude', 'Stripe webhook, and hold stock for a few minutes during checkout', { blocker: true, waitingOn: 'Stripe test keys', notes: 'Stops overselling the last item (docs/DATABASE.md).' }],
  ['p3-abuse', 'p3', 'todo', 'Claude', 'Rate limits and Turnstile on sign-in and contact forms', { blocker: true }],
  ['p3-headers', 'p3', 'todo', 'Claude', 'Security headers (_headers file)'],
  ['p3-github', 'p3', 'todo', 'You', 'GitHub token so the recipe editor works on the live site', { notes: 'Fine-grained, this repository only, Contents read and write. SJT_GITHUB_TOKEN and SJT_GITHUB_REPO.' }],
  ['p3-mapbox', 'p3', 'todo', 'You', 'Restrict the Mapbox token to the site’s address'],

  ['p4-policies', 'p4', 'todo', 'You', 'Review the shipping, returns and privacy pages', { blocker: true, high: true }],
  ['p4-products', 'p4', 'todo', 'You', 'Confirm print partners, samples and real prices for launch products', { blocker: true, notes: 'Each product page lists its open questions. Mark the rest Coming soon or Hidden in Products.' }],
  ['p4-photos', 'p4', 'todo', 'Intern', 'Photograph finished products and replace preview images'],
  ['p4-drafts', 'p4', 'todo', 'Intern', 'Finish and proofread the two draft recipes (Beet Power, Green Lime-Lemon)'],
  ['p4-preview', 'p4', 'todo', 'Claude', 'Deploy a private preview with the shop closed', { blocker: true }],
  ['p4-testpass', 'p4', 'todo', 'Intern', 'Test pass on the preview: sign in, order with a test card, track, message, refund', { blocker: true }],
  ['p4-live', 'p4', 'todo', 'You', 'Switch Stripe to live keys and open the shop (SJT_SHOP_OPEN=true)', { blocker: true, notes: 'Last step. Also needs SJT_ALLOW_LIVE_PAYMENTS=true.' }],

  ['p5-pwa', 'p5', 'todo', 'Claude', 'Installable web app for desktop and phones (icon, offline basics)'],
  ['p5-keys', 'p5', 'todo', 'Claude', 'App sign-in keys (apps don’t use browser cookies)'],
  ['p5-api', 'p5', 'todo', 'Claude', 'Stable, documented list of server addresses for the apps'],
  ['p5-push', 'p5', 'todo', 'Claude', 'Push notifications for shipped orders and replies'],
  ['p5-plan', 'p5', 'todo', 'You', 'Decide how the phone app is built and who builds it'],
];

export function seedTasks(at: string): Task[] {
  return SEED.map(([id, milestone, status, owner, title, extra], index) => ({
    id, title, milestone, status, owner,
    launchBlocker: Boolean(extra?.blocker), priority: extra?.high ? 'high' : 'normal',
    ...(extra?.waitingOn ? { waitingOn: extra.waitingOn } : {}), ...(extra?.notes ? { notes: extra.notes } : {}),
    order: index, createdAt: at, updatedAt: at, updatedBy: 'system',
  }));
}
