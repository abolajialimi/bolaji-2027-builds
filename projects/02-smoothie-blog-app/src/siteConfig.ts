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

export const site = {
  advertEmail: emailAddress(import.meta.env.VITE_SJT_ADVERT_EMAIL),
};

// Footer follow links, in the order they appear. Unset ones are left out.
export const socialProfiles = ([
  { network: 'tiktok', name: 'TikTok', url: httpsUrl(import.meta.env.VITE_SJT_TIKTOK_URL) },
  { network: 'youtube', name: 'YouTube', url: httpsUrl(import.meta.env.VITE_SJT_YOUTUBE_URL) },
  { network: 'pinterest', name: 'Pinterest', url: httpsUrl(import.meta.env.VITE_SJT_PINTEREST_URL) },
  { network: 'facebook', name: 'Facebook', url: httpsUrl(import.meta.env.VITE_SJT_FACEBOOK_URL) },
  { network: 'instagram', name: 'Instagram', url: httpsUrl(import.meta.env.VITE_SJT_INSTAGRAM_URL) },
] as const).filter((profile): profile is typeof profile & { url: string } => Boolean(profile.url));
