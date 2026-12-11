// Public site details, set in .env.local (see .env.example). Anything left empty
// is simply not shown, so a half-set-up site never shows a broken link.

function httpsUrl(value: string | undefined) {
  const text = value?.trim();
  return text && /^https:\/\/\S+$/.test(text) ? text : undefined;
}

function emailAddress(value: string | undefined) {
  const text = value?.trim();
  return text && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text : undefined;
}

const advertEmail = emailAddress(import.meta.env.VITE_SJT_ADVERT_EMAIL);

export const site = {
  advertEmail,
  // For privacy questions; falls back to the advertising address if not set.
  contactEmail: emailAddress(import.meta.env.VITE_SJT_CONTACT_EMAIL) || advertEmail,
};

// Email signup. Each service expects the reader's email under a different field name.
const NEWSLETTER_FIELDS = { kit: 'email_address', buttondown: 'email', mailchimp: 'EMAIL' } as const;
export type NewsletterProvider = keyof typeof NEWSLETTER_FIELDS;

function newsletterSettings() {
  const provider = import.meta.env.VITE_SJT_NEWSLETTER_PROVIDER?.trim().toLowerCase();
  const raw = import.meta.env.VITE_SJT_NEWSLETTER_FORM_URL?.trim();
  // https only, except a local test address during development.
  const url = raw && (/^https:\/\/\S+$/.test(raw) || (import.meta.env.DEV && /^http:\/\/localhost[:/]\S*$/.test(raw))) ? raw : undefined;
  if (!url || !provider || !(provider in NEWSLETTER_FIELDS)) return undefined;
  return { provider: provider as NewsletterProvider, formUrl: url, emailField: NEWSLETTER_FIELDS[provider as NewsletterProvider] };
}

export const newsletter = newsletterSettings();

// Footer follow links, in the order they appear. Unset ones are left out.
export const socialProfiles = ([
  { network: 'tiktok', name: 'TikTok', url: httpsUrl(import.meta.env.VITE_SJT_TIKTOK_URL) },
  { network: 'youtube', name: 'YouTube', url: httpsUrl(import.meta.env.VITE_SJT_YOUTUBE_URL) },
  { network: 'pinterest', name: 'Pinterest', url: httpsUrl(import.meta.env.VITE_SJT_PINTEREST_URL) },
  { network: 'facebook', name: 'Facebook', url: httpsUrl(import.meta.env.VITE_SJT_FACEBOOK_URL) },
  { network: 'instagram', name: 'Instagram', url: httpsUrl(import.meta.env.VITE_SJT_INSTAGRAM_URL) },
] as const).filter((profile): profile is typeof profile & { url: string } => Boolean(profile.url));
