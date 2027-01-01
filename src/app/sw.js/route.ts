import { FREE_URL, handoverAt, SITE_MARK } from "@/lib/site-url";

export const dynamic = "force-static";

/* A safety net for people who have been here before. The browser keeps this
 * small worker, so it still runs on the day the paid domain stops answering or
 * shows a parking page, and opens the same page on the free address instead.
 * Until the handover date it does nothing at all. It never caches anything. */
export async function GET() {
  const script = `const FREE = ${JSON.stringify(FREE_URL)};
const FROM = ${await handoverAt()};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate" || Date.now() < FROM) return;
  const { pathname, search } = new URL(e.request.url);
  const free = () => Response.redirect(FREE + pathname + search, 302);
  e.respondWith(
    fetch(e.request).then(
      (res) => (res.headers.get("x-site") === ${JSON.stringify(SITE_MARK)} ? res : free()),
      (err) => {
        if (!navigator.onLine) throw err;
        return free();
      }
    )
  );
});
`;
  return new Response(script, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" },
  });
}
