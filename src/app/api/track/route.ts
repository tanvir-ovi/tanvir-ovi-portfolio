import { ensureSchema, insightsConfigured, sql } from "@/lib/insights/db";
import { siteForHost } from "@/lib/insights/sites";
import { browser, device, isBot, os } from "@/lib/insights/ua";

/* Collector for the visitor insights script (public/insights.js).
 *
 * Accepts two kinds of beacon from the tracked sites only:
 *   pv  a page view   → stores one row, answers { id }
 *   hb  a heartbeat   → updates time on page for that row
 *
 * Country and city come from Vercel's edge headers. The visitor's IP address
 * is never stored, and nothing here can identify a person by name. */

export const dynamic = "force-dynamic";

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

function cors(origin: string | null): Record<string, string> {
  return origin
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      }
    : {};
}

const clip = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idOk = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{16,64}$/.test(v);

function header(request: Request, name: string): string {
  const raw = request.headers.get(name) ?? "";
  try {
    return decodeURIComponent(raw).slice(0, 80);
  } catch {
    return raw.slice(0, 80);
  }
}

function coord(request: Request, name: string): number | null {
  const v = Number(request.headers.get(name));
  // Rounded to about 10 km: enough for a map dot, not a street.
  return Number.isFinite(v) && v !== 0 ? Math.round(v * 10) / 10 : null;
}

export function OPTIONS(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = siteForHost(hostOf(origin)) ? origin : null;
  return new Response(null, { status: 204, headers: cors(allowed) });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const sourceHost = hostOf(origin) ?? hostOf(request.headers.get("referer"));
  const site = siteForHost(sourceHost);
  const headers = cors(site && origin ? origin : null);

  if (!site) return new Response(null, { status: 403, headers });
  if (!insightsConfigured()) return new Response(null, { status: 204, headers });

  const ua = request.headers.get("user-agent") ?? "";
  if (isBot(ua)) return new Response(null, { status: 204, headers });

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 4096) return new Response(null, { status: 413, headers });
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return new Response(null, { status: 400, headers });
  }

  try {
    await ensureSchema();
    const db = sql();

    if (body.t === "hb") {
      const id = Number(body.id);
      const ms = Math.max(0, Math.min(Number(body.ms) || 0, 6 * 3600 * 1000));
      if (!Number.isSafeInteger(id) || !idOk(body.sid)) return new Response(null, { status: 400, headers });
      await db`
        UPDATE insight_views
           SET duration_ms = GREATEST(duration_ms, ${Math.round(ms)}), last_seen = now()
         WHERE id = ${id} AND session_id = ${body.sid} AND ts > now() - interval '12 hours'`;
      return new Response(null, { status: 204, headers });
    }

    if (body.t !== "pv" || !idOk(body.vid) || !idOk(body.sid)) {
      return new Response(null, { status: 400, headers });
    }

    const path = clip(body.path, 300) || "/";
    const referrer = clip(body.ref, 500);
    const refHost = hostOf(referrer)?.replace(/^www\./, "") ?? null;
    const sw = Math.max(0, Math.min(Number(body.sw) || 0, 10000));
    const sh = Math.max(0, Math.min(Number(body.sh) || 0, 10000));

    const rows = (await db`
      INSERT INTO insight_views
        (site, host, path, title, referrer, ref_host, src_tag, utm_source, utm_medium, utm_campaign,
         country, region, city, lat, lon, device, browser, os, screen, lang, tz,
         visitor_id, session_id, is_new)
      VALUES
        (${site.key}, ${sourceHost}, ${path}, ${clip(body.title, 200) || null}, ${referrer || null}, ${refHost},
         ${clip(body.from, 80).toLowerCase() || null}, ${clip(body.us, 80) || null}, ${clip(body.um, 80) || null},
         ${clip(body.uc, 120) || null},
         ${header(request, "x-vercel-ip-country") || null}, ${header(request, "x-vercel-ip-country-region") || null},
         ${header(request, "x-vercel-ip-city") || null},
         ${coord(request, "x-vercel-ip-latitude")}, ${coord(request, "x-vercel-ip-longitude")},
         ${device(ua, sw)}, ${browser(ua)}, ${os(ua)}, ${sw && sh ? `${sw}×${sh}` : null},
         ${clip(body.lang, 20) || null}, ${clip(body.tz, 64) || null},
         ${body.vid}, ${body.sid}, ${body.nv === true})
      RETURNING id`) as { id: string }[];

    return Response.json({ id: Number(rows[0]?.id) }, { headers });
  } catch (err) {
    console.error("insights: track failed", err);
    return new Response(null, { status: 500, headers });
  }
}
