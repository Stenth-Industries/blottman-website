// Mocked tests for the IndexNow notifier: no network, no real submissions.  Run: npm run test:indexnow
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run, normalizeUrl, parseSitemap, extractPage, fingerprint, retryAfterMs } from "./notify.mjs";

const ORIGIN = "https://blottman.ca";
const SHA = "a".repeat(40);
const KEY = "0123456789abcdef0123456789abcdef";
const config = { origin: ORIGIN, keyFile: `${KEY}.txt`, endpoint: "https://api.indexnow.org/indexnow", removedUrls: [] };

const page = (path, body, { canonical = ORIGIN + (path === "/" ? "" : path), robots = "", footer = "Footer v1", build = "b1" } = {}) => `<!DOCTYPE html><html><head>
<title>${path} title</title><meta name="description" content="d ${path}"/>${robots ? `<meta name="robots" content="${robots}"/>` : ""}
<link rel="canonical" href="${canonical}"/><script src="/_next/static/chunks/${build}.js"></script>
<script type="application/ld+json">{"@type":"Service","name":"${path}"}</script></head>
<body><header>Nav</header><main><h1>${body}</h1><img alt="Photo" src="/x.png"/><a href="/speeding">Speeding</a>
<script>self.__next_f.push(["${build}"])</script></main><footer>${footer}</footer></body></html>`;

function site(over = {}) {
  const s = {
    version: SHA, routes: { "/": "Home", "/speeding": "Speeding", "/privacy": "Privacy" }, opts: {},
    extraLocs: [], keyStatus: 200, keyBody: KEY, keyType: "text/plain; charset=utf-8", gone: {},
    receiver: [200], posts: [], ...over,
  };
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    if (url === config.endpoint) {
      s.posts.push(JSON.parse(init.body));
      const st = s.receiver.length > 1 ? s.receiver.shift() : s.receiver[0];
      if (st === "network") throw new Error("ECONNRESET");
      return new Response(null, { status: st, headers: st === 429 ? { "retry-after": "1" } : {} });
    }
    if (u.pathname === "/api/version") return Response.json({ sha: s.version });
    if (u.pathname === "/sitemap.xml") {
      const locs = [...Object.keys(s.routes).map((p) => ORIGIN + (p === "/" ? "" : p)), ...s.extraLocs];
      return new Response(`<urlset>${locs.map((l) => `<url><loc>${l}</loc></url>`).join("")}</urlset>`);
    }
    if (u.pathname === `/${KEY}.txt`) return new Response(s.keyBody, { status: s.keyStatus, headers: { "content-type": s.keyType } });
    if (s.gone[u.pathname]) return new Response(null, { status: s.gone[u.pathname], headers: { location: "/" } });
    if (s.routes[u.pathname] != null) return new Response(page(u.pathname, s.routes[u.pathname], s.opts[u.pathname] || s.opts["*"]), { headers: { "content-type": "text/html" } });
    return new Response("not found", { status: 404 });
  };
  return { s, fetchImpl };
}

const sleeps = [];
const base = (dir, fetchImpl, extra = {}) => ({
  mode: "live", sha: SHA, environment: "Production", stateDir: dir, config, fetchImpl,
  sleep: async (ms) => { sleeps.push(ms); }, log: () => {}, releaseWait: { attempts: 2, delayMs: 1 }, ...extra,
});
const fresh = () => mkdtempSync(join(tmpdir(), "indexnow-"));
async function baselined(siteOver) {
  const dir = fresh(); const w = site(siteOver);
  assert.equal((await run(base(dir, w.fetchImpl))).status, "baseline");
  return { dir, ...w };
}
const history = (dir) => readFileSync(join(dir, "history.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

test("URL rules: apex only, no query strings, assets, private routes or other hosts", () => {
  assert.equal(normalizeUrl("https://blottman.ca"), "https://blottman.ca/");
  assert.equal(normalizeUrl("https://blottman.ca/speeding/"), "https://blottman.ca/speeding");
  for (const bad of ["https://www.blottman.ca/speeding", "http://blottman.ca/speeding", "https://landing-v2-x.vercel.app/speeding",
    "https://blottman.ca/speeding?gclid=1", "https://blottman.ca/speeding#faq", "https://blottman.ca/api/lead",
    "https://blottman.ca/_next/static/chunks/a.js", "https://blottman.ca/logo.png", "https://blottman.ca/sitemap.xml"]) {
    assert.equal(normalizeUrl(bad), null, bad);
  }
  assert.deepEqual(parseSitemap("<loc>https://blottman.ca</loc><loc>https://www.blottman.ca/x</loc><loc>https://blottman.ca/a?b=1</loc>", ORIGIN), ["https://blottman.ca/"]);
});

test("fingerprint ignores build ids, scripts, header and footer; tracks main text, metadata and JSON-LD", () => {
  const f = (o, body = "Speeding") => fingerprint(extractPage(page("/speeding", body, o)));
  assert.equal(f({ build: "b1" }), f({ build: "b2", footer: "Footer v2" }));
  assert.notEqual(f({}), f({}, "Speeding tickets, updated"));
  assert.notEqual(f({}), f({ canonical: ORIGIN + "/other" }));
});

test("preview deployments are skipped without touching state", async () => {
  const dir = fresh(); const { fetchImpl, s } = site();
  const r = await run(base(dir, fetchImpl, { environment: "Preview" }));
  assert.equal(r.status, "skipped-preview");
  assert.equal(existsSync(join(dir, "history.jsonl")), false);
  assert.equal(s.posts.length, 0);
});

test("mode off does nothing", async () => {
  const { fetchImpl, s } = site();
  assert.equal((await run(base(fresh(), fetchImpl, { mode: "off" }))).status, "off");
  assert.equal(s.posts.length, 0);
});

test("first run is a baseline: nothing submitted, no backfill", async () => {
  const { dir, s } = await baselined();
  assert.equal(s.posts.length, 0);
  assert.equal(Object.keys(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).pages).length, 3);
});

test("empty diff and template-only change submit nothing", async () => {
  const { dir, fetchImpl, s } = await baselined();
  assert.equal((await run(base(dir, fetchImpl))).status, "no-changes");
  s.opts["*"] = { footer: "New footer", build: "b9" };
  assert.equal((await run(base(dir, fetchImpl))).status, "no-changes");
  assert.equal(s.posts.length, 0);
});

test("one updated canonical route is submitted once, with host, key and keyLocation", async () => {
  const { dir, fetchImpl, s } = await baselined();
  s.routes["/speeding"] = "Speeding, new section";
  const r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "received");
  assert.deepEqual(s.posts[0], { host: "blottman.ca", key: KEY, keyLocation: `${ORIGIN}/${KEY}.txt`, urlList: [`${ORIGIN}/speeding`] });
  assert.equal(JSON.stringify(history(dir)).includes(KEY), false, "key must never be written to history");
  assert.equal((await run(base(dir, fetchImpl))).status, "no-changes", "re-delivery after success submits nothing");
  assert.equal(s.posts.length, 1);
});

test("new route is submitted; 202 recorded as accepted", async () => {
  const { dir, fetchImpl, s } = await baselined({ receiver: [202] });
  s.routes["/fees"] = "Fees";
  const r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "accepted");
  assert.deepEqual(r.added, [`${ORIGIN}/fees`]);
});

test("removed route: submitted only when classified and it answers 404/410/permanent redirect", async () => {
  const { dir, fetchImpl, s } = await baselined();
  delete s.routes["/privacy"];
  let r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "no-changes");
  assert.deepEqual(r.unclassified, [`${ORIGIN}/privacy`]);
  assert.equal(s.posts.length, 0);
  r = await run(base(dir, fetchImpl, { config: { ...config, removedUrls: [`${ORIGIN}/privacy`] } }));
  assert.equal(r.status, "received");
  assert.deepEqual(s.posts[0].urlList, [`${ORIGIN}/privacy`]);
  // a classified removal that still answers 200 is held back
  const b = await baselined();
  b.s.extraLocs = []; const kept = b.s.routes["/privacy"]; delete b.s.routes["/privacy"];
  b.s.gone["/privacy"] = 302;
  r = await run(base(b.dir, b.fetchImpl, { config: { ...config, removedUrls: [`${ORIGIN}/privacy`] } }));
  assert.equal(r.status, "no-changes"); assert.equal(b.s.posts.length, 0); assert.ok(kept);
});

test("duplicate webhook delivery with unchanged state is not submitted twice", async () => {
  const { dir, fetchImpl, s } = await baselined();
  s.routes["/speeding"] = "Changed";
  const manifestBefore = readFileSync(join(dir, "manifest.json"), "utf8");
  assert.equal((await run(base(dir, fetchImpl))).status, "received");
  // simulate the state push having failed: manifest rolled back, history kept
  const { writeFileSync } = await import("node:fs");
  writeFileSync(join(dir, "manifest.json"), manifestBefore);
  assert.equal((await run(base(dir, fetchImpl))).status, "duplicate");
  assert.equal(s.posts.length, 1);
});

test("wrong origin, www/preview/query URLs in the sitemap and non-self-canonical pages are excluded", async () => {
  const bad = await run(base(fresh(), site().fetchImpl, { config: { ...config, origin: "https://www.blottman.ca" } }));
  assert.equal(bad.status, "error"); assert.ok(bad.failed);
  const { dir, fetchImpl, s } = await baselined();
  s.extraLocs = ["https://www.blottman.ca/x", "https://blottman.ca/speeding?gclid=1", "https://landing-v2-sandy.vercel.app/y"];
  s.routes["/new-page"] = "New"; s.opts["/new-page"] = { canonical: ORIGIN + "/speeding" };
  s.routes["/hidden"] = "Hidden"; s.opts["/hidden"] = { robots: "noindex" };
  const r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "no-changes");
  assert.deepEqual(r.ineligible.map((i) => i.url).sort(), [`${ORIGIN}/hidden`, `${ORIGIN}/new-page`]);
});

test("release not live on the apex: skipped, state untouched for the next run", async () => {
  const { dir, fetchImpl, s } = await baselined();
  s.routes["/speeding"] = "Changed"; s.version = "b".repeat(40);
  const r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "skipped-not-live"); assert.equal(s.posts.length, 0);
  s.version = SHA;
  assert.deepEqual((await run(base(dir, fetchImpl))).urls, [`${ORIGIN}/speeding`]);
});

test("unavailable or wrong key file: nothing sent, URLs kept pending, run marked failed", async () => {
  for (const over of [{ keyStatus: 404 }, { keyBody: "wrong" }, { keyType: "text/html" }]) {
    const { dir, fetchImpl, s } = await baselined();
    Object.assign(s, over); s.routes["/speeding"] = "Changed";
    const r = await run(base(dir, fetchImpl));
    assert.equal(r.status, "key-unavailable"); assert.ok(r.failed); assert.equal(s.posts.length, 0);
    Object.assign(s, { keyStatus: 200, keyBody: KEY, keyType: "text/plain" });
    const again = await run(base(dir, fetchImpl));
    assert.equal(again.status, "received"); assert.deepEqual(s.posts[0].urlList, [`${ORIGIN}/speeding`]);
  }
});

test("retryable failures: bounded backoff, then success", async () => {
  const { dir, fetchImpl, s } = await baselined({ receiver: [429, "network", 200] });
  s.routes["/speeding"] = "Changed"; sleeps.length = 0;
  const r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "received"); assert.deepEqual(r.attempts, [3]);
  assert.equal(s.posts.length, 3); assert.deepEqual(sleeps, [1000, 15000]);
});

test("retryable failure that persists: 3 attempts max, URLs pending and retried next run", async () => {
  const { dir, fetchImpl, s } = await baselined({ receiver: [503] });
  s.routes["/speeding"] = "Changed";
  const r = await run(base(dir, fetchImpl));
  assert.equal(r.status, "failed"); assert.ok(r.retryable); assert.equal(s.posts.length, 3);
  s.receiver = [200];
  const next = await run(base(dir, fetchImpl));
  assert.equal(next.status, "received"); assert.deepEqual(next.retried, [`${ORIGIN}/speeding`]);
});

test("permanent failures (400/403/422) are not retried", async () => {
  for (const code of [400, 403, 422]) {
    const { dir, fetchImpl, s } = await baselined({ receiver: [code] });
    s.routes["/speeding"] = "Changed";
    const r = await run(base(dir, fetchImpl));
    assert.equal(r.status, "failed"); assert.equal(r.retryable, false); assert.equal(s.posts.length, 1);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).pending, [`${ORIGIN}/speeding`]);
  }
});

test("dry-run never POSTs and keeps changes pending until live mode sends them", async () => {
  const { dir, fetchImpl, s } = await baselined();
  s.routes["/speeding"] = "Changed";
  const r = await run(base(dir, fetchImpl, { mode: "dry-run" }));
  assert.equal(r.status, "dry-run"); assert.deepEqual(r.urls, [`${ORIGIN}/speeding`]); assert.equal(s.posts.length, 0);
  s.routes["/privacy"] = "Privacy v2";
  const r2 = await run(base(dir, fetchImpl, { mode: "dry-run" }));
  assert.deepEqual(r2.urls, [`${ORIGIN}/privacy`, `${ORIGIN}/speeding`], "earlier dry-run change is still pending");
  assert.equal(s.posts.length, 0);
  const live = await run(base(dir, fetchImpl));
  assert.equal(live.status, "received");
  assert.deepEqual(s.posts[0].urlList, [`${ORIGIN}/privacy`, `${ORIGIN}/speeding`]);
  assert.equal((await run(base(dir, fetchImpl))).status, "no-changes");
});

test("Retry-After: delay-seconds and HTTP-date forms are honoured, capped at 60 s", async () => {
  const now = () => new Date("2026-12-13T12:00:00Z");
  assert.equal(retryAfterMs("7", now), 7000);
  assert.equal(retryAfterMs("Sun, 13 Dec 2026 12:00:20 GMT", now), 20000);
  assert.equal(retryAfterMs("Sun, 13 Dec 2026 11:59:00 GMT", now), 0);
  assert.equal(retryAfterMs("soon", now), null);
  assert.equal(retryAfterMs(null, now), null);
  const { dir, fetchImpl: f0, s } = await baselined({ receiver: [429, 200] });
  const fetchImpl = async (url, init) => {
    if (url === config.endpoint && s.receiver.length > 1) { s.posts.push(JSON.parse(init.body)); s.receiver.shift();
      return new Response(null, { status: 429, headers: { "retry-after": "Sun, 13 Dec 2026 12:05:00 GMT" } }); }
    return f0(url, init);
  };
  s.routes["/speeding"] = "Changed"; sleeps.length = 0;
  const r = await run(base(dir, fetchImpl, { now }));
  assert.equal(r.status, "received"); assert.deepEqual(sleeps, [60000], "5-minute date is capped at 60 s");
});
