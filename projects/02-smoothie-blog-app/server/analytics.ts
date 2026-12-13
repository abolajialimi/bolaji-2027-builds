// Visits and the Traffic report (Admin → Traffic). Counted by SJT's own server: no cookies,
// nothing stored in the visitor's browser, and nothing sent to another company.
//
// How visitors are told apart: for each page view the server makes a scrambled code from the
// visitor's internet address, browser name and a secret that changes every day (and is then
// replaced, so the old one is gone). The code tells visits apart for that one day only; the
// internet address itself is never saved and the code can't be turned back into it.
// Someone who comes back on another day counts as a new visitor (as with Plausible and Fathom).
//
// A visit ends after 30 minutes without a new page. Time on site runs from the first page to
// the moment the visitor leaves the last one (the page says so as it closes).

import type { Store, TrafficDay } from './types';

export const VISIT_GAP_MS = 30 * 60_000;
export const KEEP_DAYS = 400;
const MAX_PAGES = 60;
const MAX_VISITS = 40;

export type Channel = 'Search' | 'Social' | 'Email' | 'Other sites' | 'Campaign' | 'Direct';
export const CHANNELS: Channel[] = ['Search', 'Social', 'Email', 'Campaign', 'Other sites', 'Direct'];

export type Visit = {
  start: number; last: number;          // milliseconds
  pages: string[];                      // in order; the first is the landing page, the last the exit page
  views?: number;                       // page views in the visit (pages stops growing after 60)
  channel: Channel;
  ref?: string;                         // the site that sent them, e.g. "pinterest.com"
  campaign?: string;                    // "source / medium / campaign" from ?utm_… tags
};
export type VisitorDay = { date: string; device: 'Phone' | 'Tablet' | 'Desktop'; country?: string; visits: Visit[] };

const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|brave|startpage|qwant|kagi|naver)\./;
const SOCIAL = /(^|\.)(pinterest|pin\.it|instagram|facebook|fb\.com|fb\.me|tiktok|youtube|youtu\.be|t\.co|x\.com|twitter|reddit|linkedin|lnkd\.in|threads\.net|whatsapp|snapchat|bsky)/;
const MAIL = /(^|\.)(mail\.|outlook\.|gmail\.|proton\.)/;
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|curl|wget|python|node-fetch|axios/i;

export function channelFor(ref: string | undefined, utm: { source?: string; medium?: string } | undefined): Channel {
  const medium = utm?.medium?.toLowerCase() || '';
  if (/e-?mail|newsletter/.test(medium)) return 'Email';
  if (/social|pin|story/.test(medium)) return 'Social';
  if (/cpc|ppc|paid|ads?$/.test(medium)) return 'Campaign';
  if (ref && MAIL.test(ref)) return 'Email';
  if (ref && SEARCH.test(ref)) return 'Search';
  if (ref && SOCIAL.test(ref)) return 'Social';
  if (utm?.source) return 'Campaign';
  return ref ? 'Other sites' : 'Direct';
}

export function deviceFor(userAgent: string): VisitorDay['device'] {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(userAgent)) return 'Tablet';
  if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(userAgent)) return 'Phone';
  return 'Desktop';
}

async function sha256(text: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes.slice(0, 12), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Today's secret. Replaced (not kept) when the day changes.
async function dailySecret(store: Store, date: string) {
  const record = await store.update<{ date: string; value: string }>('meta', 'visitorSecret', (current) => current?.date === date ? undefined : {
    date, value: Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => byte.toString(16).padStart(2, '0')).join(''),
  });
  return record?.value || (await store.get<{ value: string }>('meta', 'visitorSecret'))!.value;
}

const viewsOf = (visit: Visit) => visit.views ?? visit.pages.length;

const clean = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '';

export type TrackInput = { path?: string; ref?: string; leave?: boolean; utm?: { source?: string; medium?: string; campaign?: string } };

// Counts a page view (or, with leave, the moment someone leaves a page). Returns nothing: it
// never fails the page.
export async function trackVisit(request: Request, store: Store, input: TrackInput | undefined, at = Date.now()) {
  const path = clean(input?.path, 120);
  if (!path.startsWith('/') || path.startsWith('/admin') || path.startsWith('/api')) return;
  const userAgent = request.headers.get('user-agent') || '';
  if (!userAgent || BOTS.test(userAgent)) return;
  const host = new URL(request.url).hostname.replace(/^www\./, '');
  let ref = '';
  try { ref = input?.ref ? new URL(input.ref).hostname.replace(/^www\./, '') : ''; } catch { /* not a web address */ }
  if (ref === host) ref = '';
  const date = new Date(at).toISOString().slice(0, 10);

  // Each visitor-day is its own record, so visitors never wait on each other. (Before Dec 2026
  // page views went into one record per day, 'traffic'; those older days still count.)
  const address = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const visitor = await sha256(`${await dailySecret(store, date)}|${address}|${userAgent}|${host}`);
  const country = (request as Request & { cf?: { country?: string } }).cf?.country || request.headers.get('cf-ipcountry') || undefined;
  const utm = input?.utm && { source: clean(input.utm.source, 60), medium: clean(input.utm.medium, 60), campaign: clean(input.utm.campaign, 80) };
  await store.update<VisitorDay>('visits', `${date}-${visitor}`, (current) => {
    const day: VisitorDay = current || { date, device: deviceFor(userAgent), ...(country && country !== 'XX' && country !== 'T1' ? { country } : {}), visits: [] };
    const visits = [...day.visits];
    const last = visits[visits.length - 1];
    const ongoing = last && at - last.last < VISIT_GAP_MS ? last : undefined;
    if (input?.leave) {
      // Time on the last page. Only for the page they're on, within the visit.
      if (!ongoing || ongoing.pages[ongoing.pages.length - 1] !== path) return undefined;
      visits[visits.length - 1] = { ...ongoing, last: Math.max(ongoing.last, at) };
    } else if (ongoing) {
      visits[visits.length - 1] = { ...ongoing, last: at, views: viewsOf(ongoing) + 1, pages: ongoing.pages.length < MAX_PAGES ? [...ongoing.pages, path] : ongoing.pages };
    } else {
      if (visits.length >= MAX_VISITS) return undefined;
      const campaign = utm?.source ? [utm.source, utm.medium, utm.campaign].filter(Boolean).join(' / ') : undefined;
      visits.push({ start: at, last: at, views: 1, pages: [path], channel: channelFor(ref, utm), ...(ref ? { ref } : {}), ...(campaign ? { campaign } : {}) });
    }
    return { ...day, visits };
  });
}

// ------------------------------------------------------------ the report

type Count = { name: string; count: number };
export type TrafficTotals = { visits: number; visitors: number; pageViews: number; pagesPerVisit: number; avgSeconds: number; bounceRate: number };
export type TrafficReport = {
  from: string; to: string;
  totals: TrafficTotals; previous: TrafficTotals;
  days: { date: string; visits: number; visitors: number; pageViews: number }[];
  pages: { path: string; views: number; visitors: number; exits: number }[];
  landing: { path: string; visits: number; bounceRate: number }[];
  exits: { path: string; exits: number; exitRate: number }[];
  channels: Count[]; sites: Count[]; campaigns: Count[]; devices: Count[]; countries: Count[];
  countingSince?: string;  // the first day visits were counted (page views alone before that)
};

const DAY = 86_400_000;
export const isDate = (text: string | null): text is string => Boolean(text && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)));
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const ranked = (map: Map<string, number>, limit = 20): Count[] => [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([name, count]) => ({ name, count }));
const add = (map: Map<string, number>, key: string, by = 1) => map.set(key, (map.get(key) || 0) + by);
const share = (part: number, whole: number) => whole ? Math.round((part / whole) * 1000) / 10 : 0;

// Older days ('traffic' records) for dates with no visitor records: page views only.
const olderDays = (people: VisitorDay[], trafficDays: TrafficDay[]) => {
  const counted = new Set(people.map((person) => person.date));
  return trafficDays.filter((day) => !counted.has(day.date));
};

function totals(people: VisitorDay[], trafficDays: TrafficDay[]): TrafficTotals {
  const visits = people.flatMap((person) => person.visits);
  const visitPages = visits.reduce((sum, visit) => sum + viewsOf(visit), 0);
  const pageViews = visitPages + olderDays(people, trafficDays).reduce((sum, day) => sum + day.total, 0);
  return {
    visits: visits.length,
    visitors: people.length,
    pageViews,
    pagesPerVisit: visits.length ? Math.round((visitPages / visits.length) * 10) / 10 : 0,
    avgSeconds: visits.length ? Math.round(visits.reduce((sum, visit) => sum + (visit.last - visit.start), 0) / visits.length / 1000) : 0,
    bounceRate: share(visits.filter((visit) => visit.pages.length === 1).length, visits.length),
  };
}

export async function trafficReport(store: Store, from: string, to: string): Promise<TrafficReport> {
  const length = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const before = { from: shift(from, -length), to: shift(from, -1) };
  const [allPeople, allDays] = await Promise.all([store.list<VisitorDay>('visits'), store.list<TrafficDay>('traffic')]);
  const within = <T extends { date: string }>(list: T[], start: string, end: string) => list.filter((item) => item.date >= start && item.date <= end);
  const people = within(allPeople, from, to);
  const trafficDays = within(allDays, from, to);
  const visits = people.flatMap((person) => person.visits.map((visit) => ({ ...visit, person })));

  const views = new Map<string, number>(), viewers = new Map<string, Set<VisitorDay>>(), exitsBy = new Map<string, number>();
  const landingBy = new Map<string, number>(), landingBounces = new Map<string, number>();
  const channels = new Map<string, number>(), sites = new Map<string, number>(), campaigns = new Map<string, number>();
  const devices = new Map<string, number>(), countries = new Map<string, number>();
  for (const visit of visits) {
    for (const page of visit.pages) {
      add(views, page);
      viewers.set(page, (viewers.get(page) || new Set()).add(visit.person));
    }
    add(exitsBy, visit.pages[visit.pages.length - 1]);
    add(landingBy, visit.pages[0]);
    if (visit.pages.length === 1) add(landingBounces, visit.pages[0]);
    add(channels, visit.channel);
    if (visit.ref) add(sites, visit.ref);
    if (visit.campaign) add(campaigns, visit.campaign);
  }
  for (const person of people) {
    add(devices, person.device);
    add(countries, person.country || 'Unknown');
  }
  const visitViews = new Map(views);
  // Days before visits were counted still have their page views.
  const older = olderDays(people, trafficDays);
  for (const day of older) for (const [page, count] of Object.entries(day.views)) add(views, page, count);

  const days = Array.from({ length }, (_, index) => {
    const date = shift(from, index);
    const dayPeople = people.filter((person) => person.date === date);
    const pageViews = dayPeople.reduce((sum, person) => sum + person.visits.reduce((count, visit) => count + viewsOf(visit), 0), 0) + (older.find((day) => day.date === date)?.total || 0);
    return { date, visits: dayPeople.reduce((sum, person) => sum + person.visits.length, 0), visitors: dayPeople.length, pageViews };
  });
  const first = allPeople.reduce<string | undefined>((earliest, person) => !earliest || person.date < earliest ? person.date : earliest, undefined);

  return {
    from, to,
    totals: totals(people, trafficDays),
    previous: totals(within(allPeople, before.from, before.to), within(allDays, before.from, before.to)),
    days,
    pages: ranked(views, 50).map(({ name, count }) => ({ path: name, views: count, visitors: viewers.get(name)?.size || 0, exits: exitsBy.get(name) || 0 })),
    landing: ranked(landingBy, 30).map(({ name, count }) => ({ path: name, visits: count, bounceRate: share(landingBounces.get(name) || 0, count) })),
    exits: ranked(exitsBy, 30).map(({ name, count }) => ({ path: name, exits: count, exitRate: share(count, visitViews.get(name) || count) })),
    channels: CHANNELS.map((name) => ({ name, count: channels.get(name) || 0 })).filter((item) => item.count),
    sites: ranked(sites), campaigns: ranked(campaigns), devices: ranked(devices), countries: ranked(countries),
    ...(first ? { countingSince: first } : {}),
  };
}

// Page views since a date, for the admin overview.
export async function pageViewsSince(store: Store, from: string) {
  const [people, trafficDays] = await Promise.all([store.list<VisitorDay>('visits'), store.list<TrafficDay>('traffic')]);
  const recent = people.filter((person) => person.date >= from);
  return recent.reduce((sum, person) => sum + person.visits.reduce((count, visit) => count + viewsOf(visit), 0), 0)
    + olderDays(recent, trafficDays.filter((day) => day.date >= from)).reduce((sum, day) => sum + day.total, 0);
}

// Housekeeping: visits are kept for 400 days.
export async function pruneVisits(store: Store) {
  const cutoff = new Date(Date.now() - KEEP_DAYS * DAY).toISOString().slice(0, 10);
  let removed = 0;
  for (const [key, person] of await store.entries<VisitorDay>('visits')) if (person.date < cutoff) { await store.remove('visits', key); removed += 1; }
  return removed;
}
