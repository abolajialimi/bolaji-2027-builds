// Admin → Traffic: how many people come, how they found SJT, what they look at and where
// they leave. Counted by SJT's own server without cookies (server/analytics.ts).

import { useEffect, useState, type ReactNode } from 'react';
import builtRecipes from 'virtual:sjt-recipes';
import type { TrafficReport, TrafficTotals } from '../../server/analytics';
import { api } from '../serverApi';
import { saveCsv } from './OrderTools';
import { pageSeo } from '../../content/seo';

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const today = () => iso(Date.now());
const daysBack = (days: number) => ({ from: iso(Date.now() - (days - 1) * DAY), to: today() });
const PRESETS: [string, string, () => { from: string; to: string }][] = [
  ['7', 'Last 7 days', () => daysBack(7)],
  ['30', 'Last 30 days', () => daysBack(30)],
  ['90', 'Last 90 days', () => daysBack(90)],
  ['month', 'This month', () => ({ from: `${today().slice(0, 8)}01`, to: today() })],
  ['last-month', 'Last month', () => {
    const first = new Date(`${today().slice(0, 8)}01T00:00:00Z`);
    const end = new Date(first.getTime() - DAY);
    return { from: `${iso(end.getTime()).slice(0, 8)}01`, to: iso(end.getTime()) };
  }],
];

const shortDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const duration = (seconds: number) => seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
const number = (value: number) => value.toLocaleString('en-US');

// "/recipes/peach-ginger-smoothie" (or its old /blog address) → "The slow morning (peach ginger smoothie)"
function pageName(path: string) {
  const recipe = builtRecipes.find((item) => ['/recipes', '/blog'].some((base) => `${base}/${item.slug}` === path || `${base}/${item.id}` === path));
  if (recipe) return recipe.keyword ? `${recipe.title} (${recipe.keyword})` : recipe.title;
  if (path === '/') return 'Home';
  return pageSeo(path)?.title.replace(/ · SJT( Shop)?$/, '') || path;
}

const METRICS: [keyof TrafficTotals, string, (value: number) => string, 'up' | 'down'][] = [
  ['visits', 'Visits', number, 'up'],
  ['visitors', 'Unique visitors', number, 'up'],
  ['pageViews', 'Page views', number, 'up'],
  ['pagesPerVisit', 'Pages per visit', (value) => value.toFixed(1), 'up'],
  ['avgSeconds', 'Average time on site', duration, 'up'],
  ['bounceRate', 'Bounce rate', (value) => `${value}%`, 'down'],
];

function Change({ now, before, good }: { now: number; before: number; good: 'up' | 'down' }) {
  if (!before) return <small>{now ? 'New this period' : 'No change'}</small>;
  const change = Math.round(((now - before) / before) * 100);
  if (!change) return <small>Same as before</small>;
  const better = (change > 0) === (good === 'up');
  return <small className={better ? 'traffic-better' : 'traffic-worse'}>{change > 0 ? '▲' : '▼'} {Math.abs(change)}% vs the period before</small>;
}

function Ranked({ title, hint, rows, columns }: { title: string; hint?: string; rows: ReactNode[][]; columns: string[] }) {
  return <section className="traffic-table">
    <h2>{title}</h2>
    {hint && <p className="admin-muted">{hint}</p>}
    {rows.length ? <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr>{columns.map((column, index) => <th key={column} className={index ? 'num' : ''}>{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex} className={cellIndex ? 'num' : ''}>{cell}</td>)}</tr>)}</tbody>
    </table></div> : <p className="admin-muted">Nothing in these dates yet.</p>}
  </section>;
}

export function TrafficReportView() {
  const [preset, setPreset] = useState('30');
  const [range, setRange] = useState(daysBack(30));
  const [report, setReport] = useState<TrafficReport | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setError('');
    api<TrafficReport>(`/api/admin/traffic?from=${range.from}&to=${range.to}`).then((result) => {
      if (!current) return;
      if (result.ok) setReport(result.data); else setError(result.error);
    });
    return () => { current = false; };
  }, [range]);

  function choose(key: string) {
    setPreset(key);
    const found = PRESETS.find(([id]) => id === key);
    if (found) setRange(found[2]());
  }
  function setDate(which: 'from' | 'to', value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    setPreset('custom');
    setRange((current) => ({ ...current, [which]: value }));
  }

  function exportCsv() {
    if (!report) return;
    const { totals } = report;
    const rows: unknown[][] = [
      ['SJT traffic', `${report.from} to ${report.to}`], [],
      ['Visits', 'Unique visitors', 'Page views', 'Pages per visit', 'Average time on site (seconds)', 'Bounce rate %'],
      [totals.visits, totals.visitors, totals.pageViews, totals.pagesPerVisit, totals.avgSeconds, totals.bounceRate], [],
      ['Date', 'Visits', 'Unique visitors', 'Page views'], ...report.days.map((day) => [day.date, day.visits, day.visitors, day.pageViews]), [],
      ['Page', 'Address', 'Views', 'Visitors', 'Exits'], ...report.pages.map((row) => [pageName(row.path), row.path, row.views, row.visitors, row.exits]), [],
      ['Landing page', 'Address', 'Visits', 'Bounce rate %'], ...report.landing.map((row) => [pageName(row.path), row.path, row.visits, row.bounceRate]), [],
      ['Exit page', 'Address', 'Exits', 'Exit rate %'], ...report.exits.map((row) => [pageName(row.path), row.path, row.exits, row.exitRate]), [],
      ['How they found SJT', 'Visits'], ...report.channels.map((row) => [row.name, row.count]), [],
      ['Site that sent them', 'Visits'], ...report.sites.map((row) => [row.name, row.count]), [],
      ['Campaign (source / medium / name)', 'Visits'], ...report.campaigns.map((row) => [row.name, row.count]), [],
      ['Device', 'Visitors'], ...report.devices.map((row) => [row.name, row.count]), [],
      ['Country', 'Visitors'], ...report.countries.map((row) => [row.name, row.count]),
    ];
    saveCsv(`sjt-traffic-${report.from}-to-${report.to}.csv`, rows);
  }

  const max = Math.max(1, ...(report?.days.map((day) => Math.max(day.pageViews, day.visits)) || [1]));
  const channelTotal = report?.channels.reduce((sum, row) => sum + row.count, 0) || 0;

  return <>
    <p className="admin-muted">Counted by SJT itself, with no cookies and no banner needed: each visitor is told apart for one day by a scrambled code that can’t be traced back to them. The searches people typed come from Google Search Console once the domain is set up.</p>
    <div className="traffic-controls">
      <div className="board-launch" role="group" aria-label="Dates">
        {PRESETS.map(([key, label]) => <button key={key} type="button" className={preset === key ? 'active' : ''} aria-pressed={preset === key} onClick={() => choose(key)}>{label}</button>)}
      </div>
      <label className="traffic-date"><span>From</span><input type="date" value={range.from} max={range.to} onChange={(event) => setDate('from', event.target.value)} /></label>
      <label className="traffic-date"><span>To</span><input type="date" value={range.to} min={range.from} max={today()} onChange={(event) => setDate('to', event.target.value)} /></label>
      <button type="button" className="admin-secondary" disabled={!report} onClick={exportCsv}>Export CSV</button>
    </div>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    {!report ? !error && <p className="admin-muted">Loading…</p> : <>
      <div className="admin-tiles traffic-tiles">
        {METRICS.map(([key, label, format, good]) => <div key={key} className="admin-tile"><span>{label}</span><strong>{format(report.totals[key])}</strong><Change now={report.totals[key]} before={report.previous[key]} good={good} /></div>)}
      </div>
      {report.countingSince && report.countingSince > report.from && <p className="admin-muted">Visits have been counted since {shortDate(report.countingSince)}; before that, only page views.</p>}
      <figure className="admin-chart" aria-label={`Visits and page views per day from ${shortDate(report.from)} to ${shortDate(report.to)}`}>
        <div className="traffic-legend"><span className="views">Page views</span><span className="visits">Visits</span></div>
        <div className="admin-bars traffic-bars">{report.days.map((day) => <div key={day.date} className="traffic-day" title={`${shortDate(day.date)}: ${day.visits} visits, ${day.visitors} visitors, ${day.pageViews} page views`}>
          <div className="admin-bar views" style={{ height: `${(day.pageViews / max) * 100}%` }} />
          <div className="admin-bar visits" style={{ height: `${(day.visits / max) * 100}%` }} />
        </div>)}</div>
        <figcaption><span>{shortDate(report.from)}</span><span>{shortDate(report.to)}</span></figcaption>
      </figure>

      <h2>Where they come from</h2>
      {report.channels.length ? <ul className="traffic-channels">{report.channels.map((row) => <li key={row.name}>
        <span>{row.name}</span><div className="traffic-meter"><div style={{ width: `${(row.count / channelTotal) * 100}%` }} /></div><b>{number(row.count)}</b><em>{Math.round((row.count / channelTotal) * 100)}%</em>
      </li>)}</ul> : <p className="admin-muted">No visits in these dates yet.</p>}
      <div className="admin-two">
        <Ranked title="Sites that sent visitors" hint="Google, Pinterest, other blogs… Direct visits (typed or bookmarked) aren’t listed." columns={['Site', 'Visits']} rows={report.sites.map((row) => [row.name, number(row.count)])} />
        <Ranked title="Campaigns" hint="Links tagged ?utm_source=…&utm_medium=…&utm_campaign=…, for example in the newsletter or a Pinterest pin." columns={['Source / medium / campaign', 'Visits']} rows={report.campaigns.map((row) => [row.name, number(row.count)])} />
      </div>

      <h2>What they look at</h2>
      <Ranked title="Top pages" columns={['Page', 'Views', 'Visitors']} rows={report.pages.slice(0, 20).map((row) => [<span key="p">{pageName(row.path)}<br /><small className="admin-mono">{row.path}</small></span>, number(row.views), number(row.visitors)])} />
      <div className="admin-two">
        <Ranked title="Landing pages" hint="The first page of a visit. Bounce rate: visits that saw only that page." columns={['Page', 'Visits', 'Bounce rate']} rows={report.landing.slice(0, 15).map((row) => [pageName(row.path), number(row.visits), `${row.bounceRate}%`])} />
        <Ranked title="Exit pages" hint="The last page before people left. Exit rate: share of that page’s views that ended the visit." columns={['Page', 'Exits', 'Exit rate']} rows={report.exits.slice(0, 15).map((row) => [pageName(row.path), number(row.exits), `${row.exitRate}%`])} />
      </div>
      <div className="admin-two">
        <Ranked title="Devices" columns={['Device', 'Visitors']} rows={report.devices.map((row) => [row.name, number(row.count)])} />
        <Ranked title="Countries" hint="From Cloudflare on the live site (country only)." columns={['Country', 'Visitors']} rows={report.countries.map((row) => [row.name, number(row.count)])} />
      </div>
    </>}
  </>;
}
