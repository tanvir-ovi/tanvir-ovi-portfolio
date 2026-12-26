import { isAuthed } from "@/lib/admin/auth";
import { ensureSchema, insightsConfigured, sql } from "@/lib/insights/db";
import { TRACKED_SITES } from "@/lib/insights/sites";

/* Visitor insights for the signed-in owner: totals, a time series, who is on
 * the sites right now, breakdowns and the latest visits, in Dhaka time. */

export const dynamic = "force-dynamic";

const TZ = "Asia/Dhaka";
const RANGES = new Set([1, 7, 30, 90, 365]);

type Row = Record<string, unknown>;

/* Whitelisted breakdown columns. Only these expressions ever reach SQL text. */
const BREAKDOWNS: Record<string, string> = {
  pages: "path",
  referrers: "COALESCE(ref_host, '(direct)')",
  tags: "src_tag",
  campaigns: "COALESCE(utm_campaign, utm_source)",
  countries: "country",
  cities: "CASE WHEN city IS NULL THEN NULL ELSE city || COALESCE(', ' || country, '') END",
  devices: "device",
  browsers: "browser",
  os: "os",
  languages: "split_part(lang, '-', 1)",
  screens: "screen",
  sites: "site",
};

export async function GET(request: Request) {
  if (!(await isAuthed())) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!insightsConfigured()) {
    return Response.json({ error: "The visitor database is not connected to this deployment yet." }, { status: 503 });
  }

  const url = new URL(request.url);
  const siteParam = url.searchParams.get("site") ?? "all";
  const site = siteParam === "all" || TRACKED_SITES.some((s) => s.key === siteParam) ? siteParam : "all";
  const daysParam = Number(url.searchParams.get("days") ?? 7);
  const days = RANGES.has(daysParam) ? daysParam : 7;
  const bucket = days <= 1 ? "hour" : "day";

  try {
    await ensureSchema();
    const db = sql();
    const q = (text: string, params: unknown[] = []) => db.query(text, params) as Promise<Row[]>;

    // $1 = site filter, $2 = range start, $3 = range end
    const end = new Date();
    const start = new Date(end.getTime() - days * 86400_000);
    const prevStart = new Date(start.getTime() - days * 86400_000);
    const where = `($1::text = 'all' OR site = $1) AND ts >= $2 AND ts < $3`;

    const totalsSql = `
      WITH v AS (SELECT * FROM insight_views WHERE ${where}),
           s AS (SELECT session_id, count(*) AS n, sum(duration_ms) AS d FROM v GROUP BY session_id)
      SELECT (SELECT count(*) FROM v)::int AS pageviews,
             (SELECT count(DISTINCT visitor_id) FROM v)::int AS visitors,
             (SELECT count(*) FROM s)::int AS sessions,
             (SELECT count(DISTINCT visitor_id) FROM v WHERE is_new)::int AS new_visitors,
             (SELECT COALESCE(avg(d), 0) FROM s)::float AS avg_session_ms,
             (SELECT COALESCE(count(*) FILTER (WHERE n = 1)::float / NULLIF(count(*), 0), 0) FROM s)::float AS bounce,
             (SELECT count(DISTINCT country) FROM v)::int AS countries`;

    const breakdown = (key: string, limit = 12) =>
      q(
        `SELECT ${BREAKDOWNS[key]} AS label,
                count(DISTINCT visitor_id)::int AS visitors,
                count(*)::int AS views,
                max(ts) AS last
           FROM insight_views
          WHERE ${where} AND ${BREAKDOWNS[key]} IS NOT NULL
          GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT ${limit}`,
        [site, start, end]
      );

    const [
      totals,
      previous,
      series,
      live,
      recent,
      heat,
      tagDetail,
      points,
      ...lists
    ] = await Promise.all([
      q(totalsSql, [site, start, end]),
      q(totalsSql, [site, prevStart, start]),
      q(
        `WITH b AS (
           SELECT generate_series(date_trunc('${bucket}', $2::timestamptz AT TIME ZONE '${TZ}'),
                                  date_trunc('${bucket}', $3::timestamptz AT TIME ZONE '${TZ}'),
                                  interval '1 ${bucket}') AS t)
         SELECT b.t AS bucket,
                count(v.id)::int AS views,
                count(DISTINCT v.visitor_id)::int AS visitors
           FROM b LEFT JOIN insight_views v
             ON date_trunc('${bucket}', v.ts AT TIME ZONE '${TZ}') = b.t
            AND ($1::text = 'all' OR v.site = $1) AND v.ts >= $2 AND v.ts < $3
          GROUP BY b.t ORDER BY b.t`,
        [site, start, end]
      ),
      q(
        `SELECT DISTINCT ON (session_id)
                session_id, site, path, title, country, region, city, device, browser, os, ref_host, src_tag,
                last_seen, ts
           FROM insight_views
          WHERE ($1::text = 'all' OR site = $1) AND last_seen > now() - interval '90 seconds'
          ORDER BY session_id, last_seen DESC`,
        [site]
      ),
      q(
        `SELECT s.*,
                (SELECT count(DISTINCT session_id) FROM insight_views o
                  WHERE o.visitor_id = s.visitor_id AND o.ts < s.started)::int AS earlier_visits
           FROM (
             SELECT session_id,
                    min(visitor_id) AS visitor_id,
                    min(ts) AS started,
                    max(last_seen) AS ended,
                    min(site) AS site,
                    count(*)::int AS pageviews,
                    sum(duration_ms)::bigint AS duration_ms,
                    array_agg(path ORDER BY ts) AS paths,
                    (array_agg(country ORDER BY ts))[1] AS country,
                    (array_agg(region ORDER BY ts))[1] AS region,
                    (array_agg(city ORDER BY ts))[1] AS city,
                    (array_agg(device ORDER BY ts))[1] AS device,
                    (array_agg(browser ORDER BY ts))[1] AS browser,
                    (array_agg(os ORDER BY ts))[1] AS os,
                    (array_agg(screen ORDER BY ts))[1] AS screen,
                    (array_agg(lang ORDER BY ts))[1] AS lang,
                    (array_agg(tz ORDER BY ts))[1] AS tz,
                    (array_agg(ref_host ORDER BY ts))[1] AS ref_host,
                    (array_agg(referrer ORDER BY ts))[1] AS referrer,
                    max(src_tag) AS src_tag,
                    max(utm_source) AS utm_source,
                    max(utm_campaign) AS utm_campaign,
                    bool_or(is_new) AS is_new
               FROM insight_views
              WHERE ${where}
              GROUP BY session_id
              ORDER BY min(ts) DESC
              LIMIT 80
           ) s
          ORDER BY s.started DESC`,
        [site, start, end]
      ),
      q(
        `SELECT extract(isodow FROM ts AT TIME ZONE '${TZ}')::int AS dow,
                extract(hour FROM ts AT TIME ZONE '${TZ}')::int AS hour,
                count(*)::int AS views
           FROM insight_views WHERE ${where} GROUP BY 1, 2`,
        [site, start, end]
      ),
      q(
        `SELECT src_tag AS tag,
                count(DISTINCT session_id)::int AS visits,
                count(*)::int AS views,
                min(ts) AS first,
                max(ts) AS last,
                (array_agg(city ORDER BY ts DESC))[1] AS last_city,
                (array_agg(country ORDER BY ts DESC))[1] AS last_country,
                (array_agg(site ORDER BY ts DESC))[1] AS site
           FROM insight_views
          WHERE ($1::text = 'all' OR site = $1) AND src_tag IS NOT NULL
          GROUP BY src_tag ORDER BY max(ts) DESC LIMIT 50`,
        [site]
      ),
      q(
        `SELECT lat, lon, country, city, count(DISTINCT visitor_id)::int AS visitors
           FROM insight_views WHERE ${where} AND lat IS NOT NULL AND lon IS NOT NULL
          GROUP BY 1, 2, 3, 4 ORDER BY 5 DESC LIMIT 300`,
        [site, start, end]
      ),
      ...Object.keys(BREAKDOWNS).map((k) => breakdown(k)),
    ]);

    const breakdowns = Object.fromEntries(Object.keys(BREAKDOWNS).map((k, i) => [k, lists[i]]));

    return Response.json(
      {
        site,
        days,
        bucket,
        timezone: TZ,
        generatedAt: end.toISOString(),
        sites: TRACKED_SITES.map(({ key, label, url }) => ({ key, label, url })),
        totals: totals[0],
        previous: previous[0],
        series,
        live,
        recent,
        heat,
        tags: tagDetail,
        points,
        breakdowns,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("insights: report failed", err);
    return Response.json({ error: "Could not load the visitor data." }, { status: 500 });
  }
}
