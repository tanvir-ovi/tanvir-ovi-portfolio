import { site } from "./data";

/* Where this site lives.
 *
 * tanvir-hossain-ovi.me is a paid domain and can lapse. The free Vercel
 * address always works. Once a lapsed domain is gone it cannot redirect
 * anybody, so the move has to happen while it still answers: when an expiry
 * date comes closer than HANDOVER_DAYS, visitors are sent to the same page on
 * the free address, and the canonical links, sitemap and share cards follow.
 *
 * The expiry date is read from the .me registry once a day. Renewing the
 * domain is therefore enough to undo everything, with no change here. */

export const PRIMARY_URL = site.seo.siteUrl.replace(/\/+$/, "");
export const FREE_URL = "https://tanvir-hossain-ovi.vercel.app";

/** Sent with every page, so the service worker can tell this site from a parking page. */
export const SITE_MARK = "tanvir-hossain-ovi";

const HANDOVER_DAYS = 45;
/** Used only when the registry cannot be reached. Update it after a renewal. */
const RECORDED_EXPIRY = "2027-07-03T08:21:53Z";
const REGISTRY = `https://rdap.identitydigital.services/rdap/domain/${new URL(PRIMARY_URL).hostname}`;

async function expiry(): Promise<number> {
  try {
    const res = await fetch(REGISTRY, {
      headers: { accept: "application/rdap+json" },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const body = (await res.json()) as { events?: { eventAction?: string; eventDate?: string }[] };
      const date = Date.parse(body.events?.find((e) => e.eventAction === "expiration")?.eventDate ?? "");
      if (date) return date;
    }
  } catch {
    // fall through to the recorded date
  }
  return Date.parse(RECORDED_EXPIRY);
}

/** The moment (ms) from which visitors on the paid domain are moved to the free address. */
export async function handoverAt(): Promise<number> {
  return (await expiry()) - HANDOVER_DAYS * 86400000;
}

/** The address search engines and share cards should use today. */
export async function siteUrl(): Promise<string> {
  return Date.now() < (await handoverAt()) ? PRIMARY_URL : FREE_URL;
}
