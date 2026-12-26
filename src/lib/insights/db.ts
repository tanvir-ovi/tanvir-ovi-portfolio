import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/* Visitor insights storage: one Postgres table in the Neon database that
 * Vercel connects as DATABASE_URL. The table is created on first use, so no
 * migration step is needed. */

let client: NeonQueryFunction<false, false> | null = null;
let ready: Promise<void> | null = null;

export function insightsConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

export function sql(): NeonQueryFunction<false, false> {
  if (!client) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set.");
    client = neon(url);
  }
  return client;
}

export function ensureSchema(): Promise<void> {
  if (!ready) {
    const db = sql();
    ready = (async () => {
      await db`
        CREATE TABLE IF NOT EXISTS insight_views (
          id          BIGSERIAL PRIMARY KEY,
          ts          TIMESTAMPTZ NOT NULL DEFAULT now(),
          last_seen   TIMESTAMPTZ NOT NULL DEFAULT now(),
          site        TEXT NOT NULL,
          host        TEXT,
          path        TEXT NOT NULL,
          title       TEXT,
          referrer    TEXT,
          ref_host    TEXT,
          src_tag     TEXT,
          utm_source  TEXT,
          utm_medium  TEXT,
          utm_campaign TEXT,
          country     TEXT,
          region      TEXT,
          city        TEXT,
          lat         REAL,
          lon         REAL,
          device      TEXT,
          browser     TEXT,
          os          TEXT,
          screen      TEXT,
          lang        TEXT,
          tz          TEXT,
          visitor_id  TEXT NOT NULL,
          session_id  TEXT NOT NULL,
          is_new      BOOLEAN NOT NULL DEFAULT false,
          duration_ms INTEGER NOT NULL DEFAULT 0
        )`;
      await db`CREATE INDEX IF NOT EXISTS insight_views_ts ON insight_views (ts DESC)`;
      await db`CREATE INDEX IF NOT EXISTS insight_views_site_ts ON insight_views (site, ts DESC)`;
      await db`CREATE INDEX IF NOT EXISTS insight_views_session ON insight_views (session_id)`;
      await db`CREATE INDEX IF NOT EXISTS insight_views_last_seen ON insight_views (last_seen DESC)`;
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}
