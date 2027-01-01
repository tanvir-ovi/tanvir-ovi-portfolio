/* The sites that may send visits here, keyed by the short name used in the
 * dashboard. Visits from any other origin are refused. */

export interface TrackedSite {
  key: string;
  label: string;
  url: string;
  hosts: string[];
}

export const TRACKED_SITES: TrackedSite[] = [
  {
    key: "portfolio",
    label: "Portfolio",
    url: "https://tanvir-hossain-ovi.me",
    hosts: ["tanvir-hossain-ovi.me", "www.tanvir-hossain-ovi.me", "tanvir-hossain-ovi.vercel.app", "tanvir-ovi-portfolio.vercel.app"],
  },
  {
    key: "namira",
    label: "Namirah's portfolio",
    url: "https://namirah-tarannum-portfolio.vercel.app",
    hosts: ["namirah-tarannum-portfolio.vercel.app"],
  },
  {
    key: "tracker",
    label: "Application tracker",
    url: "https://tanvir-application-tracker.web.app",
    hosts: ["tanvir-application-tracker.web.app", "tanvir-application-tracker.firebaseapp.com"],
  },
];

export function siteForHost(host: string | null | undefined): TrackedSite | null {
  if (!host) return null;
  const h = host.toLowerCase();
  return TRACKED_SITES.find((s) => s.hosts.includes(h)) ?? null;
}

export function siteByKey(key: string): TrackedSite | null {
  return TRACKED_SITES.find((s) => s.key === key) ?? null;
}
