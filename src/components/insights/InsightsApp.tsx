"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowClockwise,
  ArrowDownRight,
  ArrowSquareOut,
  ArrowUpRight,
  CaretDown,
  CaretRight,
  CircleNotch,
  Copy,
  Desktop,
  DeviceMobile,
  DeviceTablet,
  EyeSlash,
  Eye,
  Globe,
  LinkSimple,
  PencilSimple,
  Pulse,
  SignOut,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { api, type Session } from "@/components/admin/lib";
import { Login } from "@/components/admin/AdminApp";
import { Btn, inputClass, ToastProvider, useToast } from "@/components/admin/ui";

// ------------------------------------------------------------------ types

interface Totals {
  pageviews: number;
  visitors: number;
  sessions: number;
  new_visitors: number;
  avg_session_ms: number;
  bounce: number;
  countries: number;
}
interface Item {
  label: string;
  visitors: number;
  views: number;
  last: string;
}
interface LiveRow {
  session_id: string;
  site: string;
  path: string;
  title: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  ref_host: string | null;
  src_tag: string | null;
  last_seen: string;
  ts: string;
}
interface Visit {
  session_id: string;
  visitor_id: string;
  started: string;
  ended: string;
  site: string;
  pageviews: number;
  duration_ms: number | string;
  paths: string[];
  country: string | null;
  region: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  screen: string | null;
  lang: string | null;
  tz: string | null;
  ref_host: string | null;
  referrer: string | null;
  src_tag: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  is_new: boolean;
  earlier_visits: number;
}
interface Tag {
  tag: string;
  visits: number;
  views: number;
  first: string;
  last: string;
  last_city: string | null;
  last_country: string | null;
  site: string;
}
interface Report {
  site: string;
  days: number;
  bucket: "hour" | "day";
  timezone: string;
  generatedAt: string;
  sites: { key: string; label: string; url: string }[];
  totals: Totals;
  previous: Totals;
  series: { bucket: string; views: number; visitors: number }[];
  live: LiveRow[];
  recent: Visit[];
  heat: { dow: number; hour: number; views: number }[];
  tags: Tag[];
  breakdowns: Record<string, Item[]>;
}

const RANGES = [
  { days: 1, label: "24 hours" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "12 months" },
];

const TZ = "Asia/Dhaka";

// ---------------------------------------------------------------- helpers

const nf = new Intl.NumberFormat("en");
const regionNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

function countryName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

function flag(code: string | null | undefined): string {
  if (!code || !/^[a-z]{2}$/i.test(code)) return "🌐";
  return String.fromCodePoint(...code.toUpperCase().split("").map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function place(v: { city?: string | null; region?: string | null; country?: string | null }): string {
  const parts = [v.city, v.country ? countryName(v.country) : null].filter(Boolean);
  return parts.length ? parts.join(", ") : "Unknown place";
}

function duration(ms: number | string): string {
  const s = Math.round(Number(ms) / 1000);
  if (!s) return "under 5s";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function when(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function delta(now: number, before: number): number | null {
  if (!before) return now ? null : 0;
  return (now - before) / before;
}

function siteLabel(report: Report | null, key: string): string {
  return report?.sites.find((s) => s.key === key)?.label ?? key;
}

function DeviceIcon({ name, size = 14 }: { name: string | null; size?: number }) {
  if (name === "Mobile") return <DeviceMobile size={size} />;
  if (name === "Tablet") return <DeviceTablet size={size} />;
  return <Desktop size={size} />;
}

// ------------------------------------------------------------------- root

export function InsightsApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => {
    api<Session>("session").then(setSession, () => setFailed(true));
  }, []);
  useEffect(refresh, [refresh]);

  let body;
  if (failed) body = <Centered>Could not reach the site service. Check your connection and reload.</Centered>;
  else if (!session) body = <Centered><CircleNotch size={18} className="animate-spin" /></Centered>;
  else if (!session.hasPassword) body = <Centered>The admin password is not set up for this deployment yet.</Centered>;
  else if (!session.authed) body = <Login onDone={refresh} />;
  else body = <Dashboard onSignedOut={refresh} />;

  return <ToastProvider>{body}</ToastProvider>;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[100dvh] items-center justify-center gap-3 p-6 text-sm text-foreground-muted">{children}</div>;
}

// -------------------------------------------------------------- dashboard

function Dashboard({ onSignedOut }: { onSignedOut: () => void }) {
  const [site, setSite] = useState("all");
  const [days, setDays] = useState(7);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/admin/insights?site=${site}&days=${days}`, { cache: "no-store" });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Error ${r.status}`);
      setReport(body as Report);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the visitor data.");
    } finally {
      setLoading(false);
    }
  }, [site, days]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  const t = report?.totals;
  const p = report?.previous;

  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-3 sm:px-5">
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.png" alt="" className="h-8 w-8 rounded-lg object-cover ring-1 ring-accent/30" />
            <span className="text-sm font-semibold text-foreground">Visitors</span>
          </a>
          <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[0.7rem] font-medium text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            {report ? `${report.live.length} on now` : "live"}
          </span>
          <div className="flex-1" />
          <Btn variant="ghost" size="sm" icon={loading ? <CircleNotch size={14} className="animate-spin" /> : <ArrowClockwise size={14} />} onClick={load}>
            <span className="hidden sm:inline">Refresh</span>
          </Btn>
          <Link
            href="/admin"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-foreground-muted hover:bg-surface hover:text-foreground"
          >
            <PencilSimple size={14} /> <span className="hidden sm:inline">Site editor</span>
          </Link>
          <button
            type="button"
            onClick={async () => {
              await api("logout", { method: "POST" }).catch(() => {});
              onSignedOut();
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-foreground-muted hover:bg-surface hover:text-foreground"
          >
            <SignOut size={14} /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[90rem] px-3 pb-20 pt-6 sm:px-5">
        {/* Filters */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[{ key: "all", label: "All sites" }, ...(report?.sites ?? [])].map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSite(s.key)}
                className={cn(
                  "h-9 rounded-full border px-4 text-xs font-medium transition-colors",
                  site === s.key
                    ? "border-accent/50 bg-accent-soft text-accent-strong"
                    : "border-border-strong text-foreground-muted hover:text-foreground"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 rounded-full border border-border-strong p-1">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={cn(
                  "h-7 rounded-full px-3 text-xs font-medium transition-colors",
                  days === r.days ? "bg-foreground text-background" : "text-foreground-muted hover:text-foreground"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error}</div>
        ) : null}

        {!report ? (
          <div className="flex h-64 items-center justify-center text-foreground-muted">
            <CircleNotch size={20} className="animate-spin" />
          </div>
        ) : (
          <>
            {/* KPIs */}
            <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Kpi label="Visitors" value={nf.format(t!.visitors)} change={delta(t!.visitors, p!.visitors)} />
              <Kpi label="Visits" value={nf.format(t!.sessions)} change={delta(t!.sessions, p!.sessions)} />
              <Kpi label="Page views" value={nf.format(t!.pageviews)} change={delta(t!.pageviews, p!.pageviews)} />
              <Kpi label="Avg. visit time" value={duration(t!.avg_session_ms)} change={delta(t!.avg_session_ms, p!.avg_session_ms)} />
              <Kpi label="Left after one page" value={`${Math.round(t!.bounce * 100)}%`} change={delta(t!.bounce, p!.bounce)} invert />
              <Kpi label="New visitors" value={nf.format(t!.new_visitors)} change={delta(t!.new_visitors, p!.new_visitors)} />
            </section>

            {/* Chart + live */}
            <section className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <Card title="Traffic" subtitle={`Dhaka time · by ${report.bucket}`}>
                <TrafficChart series={report.series} bucket={report.bucket} />
              </Card>
              <LiveCard rows={report.live} report={report} />
            </section>

            {/* Tracked links */}
            <section className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_26rem]">
              <TagsCard tags={report.tags} report={report} />
              <LinkBuilder report={report} />
            </section>

            {/* Recent visits */}
            <section className="mt-3">
              <RecentVisits visits={report.recent} report={report} />
            </section>

            {/* Breakdowns */}
            <section className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <ListCard title="Pages" items={report.breakdowns.pages} mono />
              <ListCard title="Came from" items={report.breakdowns.referrers} />
              <ListCard
                title="Countries"
                items={report.breakdowns.countries}
                render={(l) => (
                  <span>
                    <span className="mr-1.5">{flag(l)}</span>
                    {countryName(l)}
                  </span>
                )}
              />
              <ListCard title="Cities" items={report.breakdowns.cities} render={(l) => {
                const [city, cc] = l.split(", ");
                return <span>{city}{cc ? <span className="text-foreground-faint">, {countryName(cc)}</span> : null}</span>;
              }} />
              <ListCard title="Devices" items={report.breakdowns.devices} render={(l) => <span className="inline-flex items-center gap-1.5"><DeviceIcon name={l} /> {l}</span>} />
              <ListCard title="Browsers" items={report.breakdowns.browsers} />
              <ListCard title="Operating systems" items={report.breakdowns.os} />
              <ListCard title="Languages" items={report.breakdowns.languages} />
              <ListCard title="Campaigns (utm)" items={report.breakdowns.campaigns} empty="No utm links used yet." />
              {report.site === "all" ? (
                <ListCard title="Sites" items={report.breakdowns.sites} render={(l) => siteLabel(report, l)} />
              ) : null}
              <ListCard title="Screen sizes" items={report.breakdowns.screens} mono />
              <Card title="When people visit" subtitle="Dhaka time">
                <Heatmap cells={report.heat} />
              </Card>
            </section>

            <PrivacyCard />
            <p className="mt-6 text-center text-[0.7rem] text-foreground-faint">
              Updated {when(report.generatedAt)} · refreshes every 30 seconds
            </p>
          </>
        )}
      </main>
    </div>
  );
}

// ------------------------------------------------------------------ parts

function Card({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border border-border bg-background-elevated/70 p-4 sm:p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-[0.72rem] text-foreground-faint">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Kpi({ label, value, change, invert }: { label: string; value: string; change: number | null; invert?: boolean }) {
  const good = change === null ? null : invert ? change <= 0 : change >= 0;
  return (
    <div className="rounded-2xl border border-border bg-background-elevated/70 p-4">
      <p className="text-[0.72rem] font-medium uppercase tracking-[0.08em] text-foreground-faint">{label}</p>
      <p className="mt-2 font-display text-3xl leading-none text-foreground">{value}</p>
      <p className="mt-2 h-4 text-[0.7rem]">
        {change === null ? (
          <span className="text-foreground-faint">new this period</span>
        ) : Math.abs(change) < 0.005 ? (
          <span className="text-foreground-faint">same as before</span>
        ) : (
          <span className={cn("inline-flex items-center gap-0.5", good ? "text-emerald-300" : "text-rose-300")}>
            {change > 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
            {Math.abs(Math.round(change * 100))}% vs previous
          </span>
        )}
      </p>
    </div>
  );
}

function TrafficChart({ series, bucket }: { series: Report["series"]; bucket: "hour" | "day" }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 800;
  const H = 220;
  const pad = { l: 34, r: 8, t: 10, b: 24 };
  const max = Math.max(4, ...series.map((s) => Math.max(s.views, s.visitors)));
  const step = (W - pad.l - pad.r) / Math.max(1, series.length - 1);
  const x = (i: number) => pad.l + i * step;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const line = (key: "views" | "visitors") => series.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s[key]).toFixed(1)}`).join(" ");
  const area = (key: "views" | "visitors") => `${line(key)} L${x(series.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const fmt = (iso: string) => {
    // Buckets are Dhaka wall-clock times without an offset.
    const d = new Date(iso.replace(" ", "T").replace(/(Z|[+-]\d\d:?\d\d)?$/, "Z"));
    return bucket === "hour"
      ? new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", hour12: true }).format(d)
      : new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(d);
  };
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  const labelEvery = Math.max(1, Math.ceil(series.length / 8));
  const h = hover !== null ? series[hover] : null;

  return (
    <div className="relative">
      <div className="mb-2 flex items-center gap-4 text-[0.72rem] text-foreground-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Page views</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent-2" /> Visitors</span>
        {h ? (
          <span className="ml-auto text-foreground">
            {fmt(h.bucket)}: <b>{h.visitors}</b> visitors, <b>{h.views}</b> views
          </span>
        ) : null}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-56 w-full" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="gv" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gu" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent-2)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--accent-2)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={pad.l - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="var(--foreground-faint)">{v}</text>
          </g>
        ))}
        {series.length > 1 ? (
          <>
            <path d={area("views")} fill="url(#gv)" />
            <path d={line("views")} fill="none" stroke="var(--accent)" strokeWidth="2" />
            <path d={area("visitors")} fill="url(#gu)" />
            <path d={line("visitors")} fill="none" stroke="var(--accent-2)" strokeWidth="2" />
          </>
        ) : null}
        {series.map((s, i) => (
          <g key={s.bucket}>
            {i % labelEvery === 0 ? (
              <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--foreground-faint)">{fmt(s.bucket)}</text>
            ) : null}
            <rect x={x(i) - step / 2} y={0} width={Math.max(step, 2)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          </g>
        ))}
        {hover !== null ? (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke="var(--border-strong)" />
            <circle cx={x(hover)} cy={y(series[hover].views)} r="3.5" fill="var(--accent)" />
            <circle cx={x(hover)} cy={y(series[hover].visitors)} r="3.5" fill="var(--accent-2)" />
          </>
        ) : null}
      </svg>
    </div>
  );
}

function LiveCard({ rows, report }: { rows: LiveRow[]; report: Report }) {
  return (
    <Card title="On the sites right now" subtitle="Active in the last 90 seconds" action={<Pulse size={16} className="text-emerald-300" />}>
      {rows.length ? (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.session_id} className="rounded-xl border border-border bg-surface/60 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">{flag(r.country)} {place(r)}</span>
                <span className="text-foreground-faint">{siteLabel(report, r.site)}</span>
              </div>
              <p className="mt-1 truncate font-mono text-[0.72rem] text-accent-strong">{r.path}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[0.7rem] text-foreground-faint">
                <DeviceIcon name={r.device} size={12} /> {r.browser} on {r.os}
                {r.src_tag ? <> · link <b className="text-foreground-muted">{r.src_tag}</b></> : r.ref_host ? <> · from {r.ref_host}</> : null}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-foreground-faint">Nobody is on the sites at the moment.</p>
      )}
    </Card>
  );
}

function TagsCard({ tags, report }: { tags: Tag[]; report: Report }) {
  return (
    <Card title="Your tracked links" subtitle="Visits that came through a link with ?from= on it, all time">
      {tags.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-xs">
            <thead className="text-[0.68rem] uppercase tracking-[0.08em] text-foreground-faint">
              <tr>
                <th className="pb-2 font-medium">Link tag</th>
                <th className="pb-2 font-medium">Last opened</th>
                <th className="pb-2 font-medium">From</th>
                <th className="pb-2 text-right font-medium">Visits</th>
                <th className="pb-2 text-right font-medium">Pages</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tags.map((t) => (
                <tr key={t.tag}>
                  <td className="py-2.5 pr-3">
                    <span className="font-mono text-accent-strong">{t.tag}</span>
                    <span className="ml-2 text-foreground-faint">{siteLabel(report, t.site)}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-foreground">{when(t.last)} <span className="text-foreground-faint">· {ago(t.last)}</span></td>
                  <td className="py-2.5 pr-3 text-foreground-muted">{flag(t.last_country)} {place({ city: t.last_city, country: t.last_country })}</td>
                  <td className="py-2.5 text-right text-foreground">{t.visits}</td>
                  <td className="py-2.5 text-right text-foreground-muted">{t.views}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-sm leading-relaxed text-foreground-faint">
          No tracked links opened yet. Make one on the right, put it in an email, and it shows up here the moment
          someone clicks it.
        </p>
      )}
    </Card>
  );
}

function LinkBuilder({ report }: { report: Report }) {
  const toast = useToast();
  const [siteKey, setSiteKey] = useState("portfolio");
  const [tag, setTag] = useState("");
  const [path, setPath] = useState("/");
  const base = report.sites.find((s) => s.key === siteKey)?.url ?? report.sites[0]?.url ?? "";
  const clean = tag.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const link = clean ? `${base}${path.startsWith("/") ? path : `/${path}`}${path.includes("?") ? "&" : "?"}from=${clean}` : "";

  return (
    <Card title="Make a tracked link" subtitle="One tag per person or school, e.g. mit-smith">
      <div className="space-y-3">
        <label className="block text-[0.75rem] text-foreground-muted">
          Site
          <select value={siteKey} onChange={(e) => setSiteKey(e.target.value)} className={cn(inputClass, "mt-1 h-10")}>
            {report.sites.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-[0.75rem] text-foreground-muted">
          Tag
          <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="mit-smith" className={cn(inputClass, "mt-1 h-10")} />
        </label>
        <label className="block text-[0.75rem] text-foreground-muted">
          Page
          <input value={path} onChange={(e) => setPath(e.target.value || "/")} placeholder="/research" className={cn(inputClass, "mt-1 h-10 font-mono")} />
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface/60 p-2.5">
          <LinkSimple size={14} className="shrink-0 text-foreground-faint" />
          <span className="min-w-0 flex-1 truncate font-mono text-[0.72rem] text-foreground">{link || "Type a tag to make a link"}</span>
          <Btn
            size="sm"
            variant="primary"
            icon={<Copy size={13} />}
            disabled={!link}
            onClick={() => {
              navigator.clipboard.writeText(link).then(
                () => toast({ tone: "ok", text: "Link copied" }),
                () => toast({ tone: "error", text: "Could not copy. Select the link and copy it by hand." })
              );
            }}
          >
            Copy
          </Btn>
        </div>
      </div>
    </Card>
  );
}

function RecentVisits({ visits, report }: { visits: Visit[]; report: Report }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card title="Latest visits" subtitle={`Newest first · up to 80 in this period · Dhaka time`}>
      {visits.length ? (
        <ul className="divide-y divide-border">
          {visits.map((v) => {
            const isOpen = open === v.session_id;
            const nth = v.earlier_visits + 1;
            return (
              <li key={v.session_id}>
                <button type="button" onClick={() => setOpen(isOpen ? null : v.session_id)} className="grid w-full grid-cols-[1rem_minmax(0,1fr)] gap-x-3 py-3 text-left sm:grid-cols-[1rem_9.5rem_minmax(0,1fr)_auto]">
                  <span className="pt-0.5 text-foreground-faint">{isOpen ? <CaretDown size={12} /> : <CaretRight size={12} />}</span>
                  <span className="text-xs text-foreground">
                    {when(v.started)}
                    <span className="block text-[0.68rem] text-foreground-faint">{ago(v.started)}</span>
                  </span>
                  <span className="col-start-2 min-w-0 text-xs sm:col-start-auto">
                    <span className="font-medium text-foreground">{flag(v.country)} {place(v)}</span>
                    <span className={cn("ml-2 rounded-full px-1.5 py-0.5 text-[0.62rem] font-medium", nth > 1 ? "bg-accent-2-soft text-accent-2-strong" : "bg-accent-soft text-accent-strong")}>
                      {nth > 1 ? `${ordinal(nth)} visit` : "first visit"}
                    </span>
                    {v.src_tag ? <span className="ml-1.5 rounded-full bg-amber-400/15 px-1.5 py-0.5 font-mono text-[0.62rem] text-amber-200">{v.src_tag}</span> : null}
                    <span className="mt-1 block truncate text-[0.7rem] text-foreground-faint">
                      {report.site === "all" ? `${siteLabel(report, v.site)} · ` : ""}
                      {v.ref_host ? `from ${v.ref_host}` : v.utm_source ? `from ${v.utm_source}` : "typed or bookmarked"} · {v.pageviews} page{v.pageviews === 1 ? "" : "s"}: {v.paths.join(" → ")}
                    </span>
                  </span>
                  <span className="col-start-2 mt-1 flex items-center gap-1.5 text-[0.7rem] text-foreground-muted sm:col-start-auto sm:mt-0 sm:justify-end">
                    <DeviceIcon name={v.device} size={13} /> {duration(v.duration_ms)}
                  </span>
                </button>
                {isOpen ? (
                  <div className="mb-3 ml-7 grid gap-x-6 gap-y-2 rounded-xl border border-border bg-surface/60 p-3 text-[0.72rem] sm:grid-cols-2 lg:grid-cols-4">
                    <Detail k="Place" v={[v.city, v.region, countryName(v.country)].filter(Boolean).join(", ")} />
                    <Detail k="Device" v={`${v.device ?? "?"} · ${v.browser ?? "?"} on ${v.os ?? "?"}`} />
                    <Detail k="Screen" v={v.screen ?? "?"} />
                    <Detail k="Language · time zone" v={`${v.lang ?? "?"} · ${v.tz ?? "?"}`} />
                    <Detail k="Came from" v={v.referrer ?? "No referrer (typed, bookmarked, email app or private link)"} />
                    <Detail k="Link tag / campaign" v={[v.src_tag, v.utm_campaign, v.utm_source].filter(Boolean).join(" · ") || "None"} />
                    <Detail k="Time on site" v={`${duration(v.duration_ms)} · until ${when(v.ended)}`} />
                    <Detail k="This browser" v={nth > 1 ? `has visited ${nth} times` : "first time here"} />
                    <div className="sm:col-span-2 lg:col-span-4">
                      <p className="text-foreground-faint">Pages in order</p>
                      <ol className="mt-1 flex flex-wrap gap-1.5">
                        {v.paths.map((path, i) => (
                          <li key={i} className="rounded-md bg-background px-2 py-1 font-mono text-accent-strong">{i + 1}. {path}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-foreground-faint">No visits in this period yet.</p>
      )}
    </Card>
  );
}

function Detail({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <p className="text-foreground-faint">{k}</p>
      <p className="mt-0.5 break-words text-foreground">{v}</p>
    </div>
  );
}

function ListCard({
  title,
  items,
  render,
  mono,
  empty = "Nothing yet.",
}: {
  title: string;
  items: Item[] | undefined;
  render?: (label: string) => React.ReactNode;
  mono?: boolean;
  empty?: string;
}) {
  const max = Math.max(1, ...(items ?? []).map((i) => i.visitors));
  return (
    <Card title={title} action={<span className="text-[0.68rem] uppercase tracking-[0.08em] text-foreground-faint">Visitors</span>}>
      {items?.length ? (
        <ul className="space-y-1.5">
          {items.map((i) => (
            <li key={i.label} className="relative overflow-hidden rounded-lg px-2.5 py-1.5">
              <span className="absolute inset-y-0 left-0 rounded-lg bg-accent-soft" style={{ width: `${(i.visitors / max) * 100}%` }} />
              <span className="relative flex items-center justify-between gap-3 text-xs">
                <span className={cn("min-w-0 truncate text-foreground", mono && "font-mono text-[0.72rem]")}>{render ? render(i.label) : i.label}</span>
                <span className="shrink-0 tabular-nums text-foreground-muted">
                  {nf.format(i.visitors)}
                  <span className="ml-2 text-foreground-faint">{nf.format(i.views)} views</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-foreground-faint">{empty}</p>
      )}
    </Card>
  );
}

function Heatmap({ cells }: { cells: Report["heat"] }) {
  const grid = useMemo(() => {
    const g = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
    cells.forEach((c) => (g[c.dow - 1][c.hour] = c.views));
    return g;
  }, [cells]);
  const max = Math.max(1, ...grid.flat());
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <div>
      <div className="grid grid-cols-[2rem_repeat(24,minmax(0,1fr))] gap-[3px]">
        {grid.map((row, d) => (
          <div key={d} className="contents">
            <span className="text-[0.62rem] leading-[0.9rem] text-foreground-faint">{days[d]}</span>
            {row.map((v, h) => (
              <span
                key={h}
                title={`${days[d]} ${h}:00 · ${v} views`}
                className="h-[0.9rem] rounded-[3px]"
                style={{ background: v ? `rgba(56,189,248,${0.15 + 0.85 * (v / max)})` : "var(--surface)" }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-[2rem_repeat(24,minmax(0,1fr))] text-[0.58rem] text-foreground-faint">
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center">{h % 6 === 0 ? h : ""}</span>
        ))}
      </div>
    </div>
  );
}

function PrivacyCard() {
  const toast = useToast();
  // Rendered only in the browser, after the session check.
  const [off, setOff] = useState<boolean>(() => {
    try {
      return localStorage.getItem("ti_off") === "1";
    } catch {
      return false;
    }
  });
  const namira = "https://namirah-tarannum-portfolio.vercel.app/?insights=off";
  return (
    <section className="mt-3 grid gap-3 lg:grid-cols-2">
      <Card title="Leave out your own visits" subtitle="Each browser and each site keeps its own setting">
        <div className="flex flex-wrap items-center gap-2">
          <Btn
            size="sm"
            variant={off ? "secondary" : "primary"}
            icon={off ? <Eye size={14} /> : <EyeSlash size={14} />}
            onClick={() => {
              try {
                if (off) localStorage.removeItem("ti_off");
                else localStorage.setItem("ti_off", "1");
                setOff(!off);
                toast({ tone: "ok", text: off ? "This browser counts again on your portfolio" : "Your portfolio visits from this browser are now left out" });
              } catch {
                toast({ tone: "error", text: "This browser blocked the setting." });
              }
            }}
          >
            {off ? "Count me again here" : "Leave me out on this browser"}
          </Btn>
          <a href={namira} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong px-3 text-xs text-foreground-muted hover:text-foreground">
            Do the same on Namirah&apos;s site <ArrowSquareOut size={12} />
          </a>
        </div>
        <p className="mt-3 text-[0.72rem] leading-relaxed text-foreground-faint">
          On your phone, open any of the sites once with <span className="font-mono">?insights=off</span> at the end of
          the address. Add <span className="font-mono">?insights=on</span> to undo it.
        </p>
      </Card>
      <Card title="What is collected" subtitle="Shown on each site as a short note">
        <p className="text-[0.75rem] leading-relaxed text-foreground-muted">
          <Globe size={13} className="mr-1 inline" />
          Page, time, the site that linked here, country and city from the network, device, browser, screen size,
          language and time zone, and a random ID kept in the visitor&apos;s browser so repeat visits can be counted. No
          names, emails or IP addresses are stored, and automated traffic and bots are filtered out.
        </p>
      </Card>
    </section>
  );
}
