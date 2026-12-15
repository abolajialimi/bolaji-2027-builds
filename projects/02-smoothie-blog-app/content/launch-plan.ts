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

// What a task holds back. The blog can go live before the shop (the shop stays closed until
// SJT_SHOP_OPEN=true), so each launch has its own blockers: the blog's are 'blog' and 'both',
// the shop's are 'shop' and 'both'.
export const AREAS = [
  ['blog', 'Blog'], ['shop', 'Shop'], ['both', 'Blog + shop'],
] as const;
export type Area = (typeof AREAS)[number][0];
export const blocksLaunch = (task: Pick<Task, 'area' | 'launchBlocker' | 'status'>, launch: 'blog' | 'shop') =>
  task.launchBlocker && task.status !== 'done' && (task.area === launch || task.area === 'both');

export type Task = {
  id: string;
  title: string;
  milestone: MilestoneId;
  area: Area;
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

type Seed = [id: string, milestone: MilestoneId, area: Area, status: TaskStatus, owner: string, title: string, extra?: { blocker?: boolean; high?: boolean; waitingOn?: string; notes?: string }];

const SEED: Seed[] = [
  ['built-blog', 'built', 'blog', 'done', 'Claude', 'Blog: recipes, search, filters, kitchen mode, shopping list'],
  ['built-nearby', 'built', 'blog', 'done', 'Claude', 'Nearby: map, opening hours, shareable searches'],
  ['built-shop', 'built', 'shop', 'done', 'Claude', 'Shop: 16 products, 3D design studio, gift set, bag and checkout'],
  ['built-accounts', 'built', 'shop', 'done', 'Claude', 'Accounts with email-link sign-in, order tracking, messages'],
  ['built-admin', 'built', 'both', 'done', 'Claude', 'Admin: orders, refunds, inbox replies, customers, emails, activity'],
  ['built-stock', 'built', 'both', 'done', 'Claude', 'Stock counts (shop) and recipe editor (blog) in admin'],
  ['built-seo', 'built', 'blog', 'done', 'Claude', 'SEO basics (search phrases in 7 places), Admin → SEO check, and Traffic reports', { notes: 'Plan: docs/SEO-AND-GROWTH.md.' }],

  ['p1-account', 'p1', 'both', 'todo', 'You', 'Create a Cloudflare account and a Pages project connected to GitHub', { blocker: true, high: true, notes: 'Root directory projects/02-smoothie-blog-app, build npm run build, output dist. Steps: docs/DATABASE.md. This alone is enough to put the blog online.' }],
  ['p1-login', 'p1', 'shop', 'todo', 'You', 'Sign wrangler in on the Mac (npx wrangler login)', { notes: 'Optional: everything can be done in the dashboard. Handy for database backups (npm run db:backup).' }],
  ['p1-d1', 'p1', 'shop', 'todo', 'You', 'Create the D1 database and paste its id into wrangler.toml', { blocker: true, notes: 'Dashboard: Storage & databases → D1 → Create “sjt”, then run migrations/0001_records.sql in its Console. Needed before the first deploy (docs/DATABASE.md).' }],
  ['p1-r2', 'p1', 'shop', 'todo', 'You', 'Create the R2 bucket for design files (sjt-uploads)', { blocker: true, notes: 'Shop only. Then turn it on in wrangler.toml.' }],
  ['p1-admin', 'p1', 'shop', 'todo', 'You', 'Add SJT_ADMIN_EMAILS in the Pages project settings', { blocker: true }],

  ['p2-store', 'p2', 'shop', 'done', 'Claude', 'D1 storage layer and table'],
  ['p2-safe', 'p2', 'shop', 'done', 'Claude', 'Safe saves when requests arrive together (stock, receipts, page views)'],
  ['p2-test', 'p2', 'shop', 'done', 'Claude', 'Test on a local D1 and Cloudflare’s local server'],

  ['p3-domain', 'p3', 'both', 'todo', 'You', 'Point the domain at Cloudflare and set SJT_SITE_URL', { blocker: true, high: true, notes: 'SJT launches at sjt.apinkestudio.com (apinkestudio.com bought Dec 14). Its own domain can come later; steps in docs/DATABASE.md.' }],
  ['p3-mapbox', 'p3', 'blog', 'todo', 'You', 'Restrict the Mapbox token to the site’s address', { blocker: true, notes: 'The token is visible in the page; without a restriction anyone can use it on your account.' }],
  ['p3-headers', 'p3', 'both', 'todo', 'Claude', 'Security headers (_headers file)'],
  ['p3-email', 'p3', 'shop', 'blocked', 'You', 'Resend account: verify the domain, set RESEND_API_KEY and SJT_EMAIL_FROM', { blocker: true, high: true, waitingOn: 'The domain', notes: 'Sign-in links, receipts and replies. Also needed to sign in to admin on the live site.' }],
  ['p3-stripe', 'p3', 'shop', 'todo', 'You', 'Stripe account in test mode: add the test keys', { blocker: true, notes: 'Secret key as a server secret, publishable key as VITE_STRIPE_PUBLISHABLE_KEY. Never live keys yet.' }],
  ['p3-webhook', 'p3', 'shop', 'blocked', 'Claude', 'Stripe webhook, and hold stock for a few minutes during checkout', { blocker: true, waitingOn: 'Stripe test keys', notes: 'Stops overselling the last item (docs/DATABASE.md).' }],
  ['p3-abuse', 'p3', 'shop', 'todo', 'Claude', 'Rate limits and Turnstile on sign-in and contact forms', { blocker: true }],
  ['p3-github', 'p3', 'blog', 'todo', 'You', 'GitHub token so the recipe editor works on the live site', { notes: 'Optional for launch: recipes can still be published by committing files. Fine-grained, this repository only, Contents read and write.' }],

  ['p4-privacy', 'p4', 'both', 'todo', 'You', 'Review the privacy page', { blocker: true, high: true, notes: 'Includes the new “Counting visits” section (how Traffic counts visitors without cookies).' }],
  ['p4-policies', 'p4', 'shop', 'todo', 'You', 'Review the shipping and returns pages', { blocker: true }],
  ['p4-products', 'p4', 'shop', 'todo', 'You', 'Confirm print partners, samples and real prices for launch products', { blocker: true, notes: 'Each product page lists its open questions. Mark the rest Coming soon or Hidden in Products.' }],
  ['p4-photos', 'p4', 'shop', 'todo', 'Intern', 'Photograph finished products and replace preview images'],
  ['p4-drafts', 'p4', 'blog', 'todo', 'Intern', 'Finish and proofread the two draft recipes (Beet Power, Green Lime-Lemon)', { notes: 'Not a blocker: drafts stay off the live blog until published.' }],
  ['p4-preview', 'p4', 'both', 'todo', 'Claude', 'Deploy a private preview with the shop closed', { blocker: true }],
  ['p4-blogcheck', 'p4', 'blog', 'todo', 'Intern', 'Blog check on the preview: every recipe, search, Nearby map, phone and desktop', { blocker: true }],
  ['p4-bloglive', 'p4', 'blog', 'todo', 'You', 'Put the blog live on the domain (shop stays closed)', { blocker: true, high: true }],
  ['p4-testpass', 'p4', 'shop', 'todo', 'Intern', 'Shop test pass on the preview: sign in, order with a test card, track, message, refund', { blocker: true }],
  ['p4-live', 'p4', 'shop', 'todo', 'You', 'Switch Stripe to live keys and open the shop (SJT_SHOP_OPEN=true)', { blocker: true, notes: 'Last step. Also needs SJT_ALLOW_LIVE_PAYMENTS=true. Set SJT_SHOP_OPEN in the Pages build settings too, so search engines may list the shop pages.' }],

  ['p5-pwa', 'p5', 'both', 'todo', 'Claude', 'Installable web app for desktop and phones (icon, offline basics)'],
  ['p5-keys', 'p5', 'shop', 'todo', 'Claude', 'App sign-in keys (apps don’t use browser cookies)'],
  ['p5-api', 'p5', 'both', 'todo', 'Claude', 'Stable, documented list of server addresses for the apps'],
  ['p5-push', 'p5', 'shop', 'todo', 'Claude', 'Push notifications for shipped orders and replies'],
  ['p5-plan', 'p5', 'both', 'todo', 'You', 'Decide how the phone app is built and who builds it'],

  // Getting found (docs/SEO-AND-GROWTH.md). None blocks launch; they decide how fast the blog grows.
  ['seo-research', 'p4', 'blog', 'todo', 'Intern', 'Research the search phrases for the 20 published recipes', { high: true, notes: 'Google Keyword Planner, Google Trends, autocomplete and Pinterest Trends. Note monthly searches and the top 5 results for each phrase; suggest changes in Admin → Blog → Search. Steps in docs/SEO-AND-GROWTH.md section 1.' }],
  ['seo-console', 'p4', 'blog', 'todo', 'You', 'Set up Google Search Console and Bing Webmaster Tools, and submit sitemap.xml', { high: true, notes: 'After the domain is live. Search Console shows the exact searches that found SJT.' }],
  ['seo-check', 'p4', 'blog', 'todo', 'Intern', 'Check 3 recipe pages in Google’s Rich Results Test and PageSpeed Insights', { notes: 'On the preview. Recipe cards should show the photo and time.' }],
  ['seo-email', 'p3', 'both', 'todo', 'You', 'Set up a hello@ address on the domain (Cloudflare Email Routing)', { notes: 'Free; forwards to your own inbox.' }],
  ['seo-newsletter', 'p3', 'blog', 'todo', 'You', 'Choose the newsletter service (Kit suggested) and set the signup form', { notes: 'VITE_SJT_NEWSLETTER_PROVIDER and VITE_SJT_NEWSLETTER_FORM_URL. Tag newsletter links with ?utm_medium=email so Traffic shows them.' }],
  ['seo-sections', 'p4', 'blog', 'todo', 'Claude', 'Section pages for Smoothies, Juices and Teas, each with its own phrase and intro'],
  ['seo-photos', 'p4', 'blog', 'todo', 'You', 'Real recipe photos, with descriptions that name the drink', { notes: 'Start with the top 5 pages in Traffic. Admin → SEO lists the photo descriptions to update.' }],
  ['seo-pinterest', 'p4', 'blog', 'todo', 'Intern', 'Pin every published recipe on Pinterest with its search phrase and link'],
  ['seo-links', 'p4', 'blog', 'todo', 'You', 'Ask 5 related sites to link to a recipe, with the phrase in the link text', { notes: 'Guest recipes, round-ups, Nearby spots. Never buy links.' }],
  ['seo-ga', 'p5', 'blog', 'todo', 'You', 'Decide on Google Analytics after a month of traffic (needs a cookie banner)'],
  ['seo-monthly', 'p5', 'blog', 'todo', 'You', 'Monthly: review Traffic and Search Console, then improve the pages people leave from'],
];

// The area of a starting task, for boards created before tasks had areas.
export const seedArea = (id: string): Area | undefined => SEED.find((item) => item[0] === id)?.[2];

export function seedTasks(at: string): Task[] {
  return SEED.map(([id, milestone, area, status, owner, title, extra], index) => ({
    id, title, milestone, area, status, owner,
    launchBlocker: Boolean(extra?.blocker), priority: extra?.high ? 'high' : 'normal',
    ...(extra?.waitingOn ? { waitingOn: extra.waitingOn } : {}), ...(extra?.notes ? { notes: extra.notes } : {}),
    order: index, createdAt: at, updatedAt: at, updatedBy: 'system',
  }));
}
