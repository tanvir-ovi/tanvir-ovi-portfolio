/*
 * Visitor insights for Tanvir's sites (portfolio, Namira's portfolio, the
 * application tracker). One small script, no cookies, no third parties.
 *
 *   <script defer src="https://tanvir-hossain-ovi.vercel.app/insights.js" data-site="namira"></script>
 *
 * What it sends: the page address and title, the site that linked here, the
 * ?from= / utm_ tags on the link, screen size, language, time zone, and a
 * random ID kept in this browser so repeat visits can be counted. The server
 * adds country and city from Vercel's network edge. No IP address, name or
 * email is ever stored.
 *
 * Opt out on any device: open a page with ?insights=off (and ?insights=on to
 * undo). The owner's dashboard sets this for him with one button.
 */
(function () {
  "use strict";
  var w = window,
    d = document,
    n = navigator;
  if (w.__tanvirInsights) return;
  w.__tanvirInsights = true;

  var script = d.currentScript;
  var site = (script && script.getAttribute("data-site")) || "portfolio";
  var endpoint;
  try {
    endpoint = new URL("/api/track", (script && script.src) || w.location.href).href;
  } catch {
    return;
  }

  function store(kind) {
    try {
      return kind === "s" ? w.sessionStorage : w.localStorage;
    } catch {
      return null;
    }
  }
  var ls = store("l"),
    ss = store("s");

  // Opt-out switch, settable from the URL on any of the sites.
  try {
    var flag = new URLSearchParams(w.location.search).get("insights");
    if (flag === "off" && ls) ls.setItem("ti_off", "1");
    if (flag === "on" && ls) ls.removeItem("ti_off");
  } catch {}
  if (ls && ls.getItem("ti_off") === "1") return;
  if (n.webdriver) return;
  if (/^(localhost|127\.|0\.0\.0\.0)/.test(w.location.hostname)) return;

  function rid() {
    var a = new Uint8Array(12);
    (w.crypto || w.msCrypto).getRandomValues(a);
    return Array.prototype.map
      .call(a, function (b) {
        return ("0" + b.toString(16)).slice(-2);
      })
      .join("");
  }

  var isNew = false;
  var vid = ls && ls.getItem("ti_vid");
  if (!vid) {
    vid = rid();
    isNew = true;
    if (ls) ls.setItem("ti_vid", vid);
  }
  // A session ends after 30 minutes without activity.
  var now = Date.now();
  var sid = ss && ss.getItem("ti_sid");
  var last = Number((ss && ss.getItem("ti_last")) || 0);
  if (!sid || now - last > 30 * 60 * 1000) {
    sid = rid();
    if (ss) ss.setItem("ti_sid", sid);
  }

  var current = null; // { id, path, started, active }
  var visibleSince = d.visibilityState === "visible" ? Date.now() : 0;
  var activeMs = 0;

  function touch() {
    if (ss) ss.setItem("ti_last", String(Date.now()));
  }

  function send(body, wantReply) {
    var data = JSON.stringify(body);
    if (!wantReply && n.sendBeacon) {
      try {
        if (n.sendBeacon(endpoint, new Blob([data], { type: "text/plain" }))) return Promise.resolve(null);
      } catch {}
    }
    return fetch(endpoint, {
      method: "POST",
      body: data,
      headers: { "Content-Type": "text/plain" },
      keepalive: true,
      credentials: "omit",
      mode: "cors",
    })
      .then(function (r) {
        return wantReply && r.ok ? r.json() : null;
      })
      .catch(function () {
        return null;
      });
  }

  function elapsed() {
    var extra = visibleSince ? Date.now() - visibleSince : 0;
    return Math.min(activeMs + extra, 6 * 3600 * 1000);
  }

  function flush() {
    if (!current || !current.id) return;
    send({ t: "hb", id: current.id, sid: sid, ms: Math.round(elapsed()) }, false);
    touch();
  }

  function pageview() {
    var path = w.location.pathname + w.location.search;
    if (current && current.path === path) return;
    flush();
    activeMs = 0;
    visibleSince = d.visibilityState === "visible" ? Date.now() : 0;
    var params = new URLSearchParams(w.location.search);
    var ref = "";
    try {
      if (d.referrer && new URL(d.referrer).host !== w.location.host) ref = d.referrer;
    } catch {}
    var entry = { id: null, path: path };
    current = entry;
    send(
      {
        t: "pv",
        site: site,
        path: w.location.pathname,
        title: d.title.slice(0, 200),
        ref: ref.slice(0, 500),
        from: params.get("from") || params.get("ref") || "",
        us: params.get("utm_source") || "",
        um: params.get("utm_medium") || "",
        uc: params.get("utm_campaign") || "",
        vid: vid,
        sid: sid,
        nv: isNew,
        sw: w.screen ? w.screen.width : 0,
        sh: w.screen ? w.screen.height : 0,
        lang: n.language || "",
        tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || "").slice(0, 64),
      },
      true
    ).then(function (r) {
      if (r && r.id) entry.id = r.id;
    });
    isNew = false;
    touch();
  }

  // Single-page navigation (Next.js uses pushState).
  ["pushState", "replaceState"].forEach(function (k) {
    var orig = history[k];
    history[k] = function () {
      var out = orig.apply(this, arguments);
      setTimeout(pageview, 0);
      return out;
    };
  });
  w.addEventListener("popstate", function () {
    setTimeout(pageview, 0);
  });

  d.addEventListener("visibilitychange", function () {
    if (d.visibilityState === "hidden") {
      if (visibleSince) activeMs += Date.now() - visibleSince;
      visibleSince = 0;
      flush();
    } else {
      visibleSince = Date.now();
    }
  });
  w.addEventListener("pagehide", flush);
  setInterval(function () {
    if (d.visibilityState === "visible") flush();
  }, 20000);

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", pageview);
  else pageview();
})();
