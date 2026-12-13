// IndexNow notifier: after a successful PRODUCTION deployment, tell IndexNow (Bing, Yandex, etc.) which
// canonical URLs are new, meaningfully changed or intentionally removed. Runs in GitHub Actions
// (.github/workflows/indexnow.yml), never inside the site. Docs: docs/indexnow.md.
//
//   node scripts/indexnow/notify.mjs --mode dry-run|live --sha <deployed commit> --environment <name>
//                                    --state-dir <dir> [--deployment-id <id>]
//
// Design rules (from the IndexNow brief, 2026-12-13):
// - Only https://blottman.ca, only URLs listed in the live sitemap, no query strings, assets, /api/ or other hosts.
// - "Changed" = the hash of the page's MAIN content + head metadata + JSON-LD changed since the last
//   published manifest. Header/footer/scripts/build ids are ignored, so a new build or a template-only
//   change submits nothing.
// - First run with no manifest = baseline only (no backfill of already-indexed pages).
// - Removals are submitted only when listed in config.json "removedUrls" AND the URL now answers
//   404/410 or a permanent redirect on the same host.
// - Bounded retries for 429/5xx/network only; 400/403/422 are not retried. Failed URLs stay "pending"
//   and are retried by the next run. A failure never touches the deployment itself.
// - The key is never printed. History (state-dir/history.jsonl) holds public URLs and statuses only.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const CANONICAL_ORIGIN = "https://blottman.ca";
const MAX_BATCH = 10000;
const STATIC_EXT = /\.(txt|xml|json|js|css|map|png|jpe?g|webp|gif|svg|ico|pdf|woff2?|mp4)$/i;

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

// ---------- URL rules ----------------------------------------------------------------------------------------
export function normalizeUrl(raw, origin = CANONICAL_ORIGIN) {
  let u;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (`${u.protocol}//${u.host}` !== origin) return null;           // www, previews, other hosts
  if (u.search || u.hash) return null;                                // query strings / fragments
  if (u.username || u.password || u.port) return null;
  if (/^\/(api|_next)(\/|$)/.test(u.pathname)) return null;          // private routes, build assets
  if (STATIC_EXT.test(u.pathname)) return null;                       // static files
  const path = u.pathname === "/" ? "/" : u.pathname.replace(/\/+$/, "");
  return origin + path;
}

export function parseSitemap(xml, origin) {
  const out = new Set();
  for (const m of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    const n = normalizeUrl(m[1].replace(/&amp;/g, "&"), origin);
    if (n) out.add(n);
  }
  return [...out].sort();
}

// ---------- Content fingerprint ------------------------------------------------------------------------------
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d));
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i")); return m ? decode(m[1]) : null; };
const metaTag = (html, re) => (html.match(re) || [])[0] || "";
const stable = (v) => Array.isArray(v) ? v.map(stable)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v;

export function extractPage(html) {
  const head = (html.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [, ""])[1];
  const title = decode(((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ""])[1]).trim());
  const description = attr(metaTag(head, /<meta[^>]+name="description"[^>]*>/i), "content");
  const robots = attr(metaTag(html, /<meta[^>]+name="robots"[^>]*>/i), "content");
  const canonical = attr(metaTag(head, /<link[^>]+rel="canonical"[^>]*>/i), "href");
  const ld = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try { return JSON.stringify(stable(JSON.parse(m[1]))); } catch { return m[1].trim(); }
  }).sort();
  let main = (html.match(/<main[^>]*>([\s\S]*)<\/main>/i) || [, ""])[1];
  main = main.replace(/<(script|style|noscript|template|svg)[\s\S]*?<\/\1>/gi, " ");
  const links = [...main.matchAll(/<a\s[^>]*>/gi)].map((m) => attr(m[0], "href")).filter(Boolean);
  const alts = [...main.matchAll(/<img\s[^>]*>/gi)].map((m) => attr(m[0], "alt")).filter(Boolean);
  const text = decode(main.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return { title, description, robots, canonical, ld, links, alts, text, hasMain: /<main[\s>]/i.test(html) };
}

export function fingerprint(page) {
  const { title, description, canonical, ld, links, alts, text } = page;
  return sha256(JSON.stringify({ title, description, canonical, ld, links, alts, text }));
}

// ---------- HTTP helpers -------------------------------------------------------------------------------------
async function get(fetchImpl, url, opts = {}) {
  return fetchImpl(url, { redirect: "manual", headers: { "user-agent": "blottman-indexnow-notifier", "cache-control": "no-cache" }, ...opts });
}

export async function checkEligible(fetchImpl, url) {
  const res = await get(fetchImpl, url);
  if (res.status !== 200) return { ok: false, reason: `status ${res.status}` };
  const xr = res.headers.get("x-robots-tag") || "";
  if (/noindex/i.test(xr)) return { ok: false, reason: "X-Robots-Tag noindex" };
  const page = extractPage(await res.text());
  if (!page.hasMain) return { ok: false, reason: "no <main> content" };
  if (page.robots && /noindex/i.test(page.robots)) return { ok: false, reason: "meta robots noindex" };
  if (normalizeUrl(page.canonical || "") !== url) return { ok: false, reason: `canonical is ${page.canonical || "missing"}` };
  return { ok: true, hash: fingerprint(page) };
}

export async function checkRemoved(fetchImpl, url, origin) {
  const res = await get(fetchImpl, url);
  if (res.status === 404 || res.status === 410) return { ok: true, how: String(res.status) };
  if (res.status === 301 || res.status === 308) {
    const loc = res.headers.get("location") || "";
    let target; try { target = new URL(loc, url); } catch { target = null; }
    if (target && `${target.protocol}//${target.host}` === origin) return { ok: true, how: `${res.status} -> ${target.pathname}` };
    return { ok: false, reason: `redirects off-site (${res.status})` };
  }
  return { ok: false, reason: `status ${res.status}` };
}

export async function checkKeyFile(fetchImpl, origin, keyFile) {
  const key = keyFile.replace(/\.txt$/, "");
  const res = await get(fetchImpl, `${origin}/${keyFile}`);
  if (res.status !== 200) return { ok: false, reason: `key file status ${res.status}` };
  const ct = res.headers.get("content-type") || "";
  if (!/^text\/plain/i.test(ct)) return { ok: false, reason: `key file content-type ${ct || "missing"}` };
  if ((await res.text()).trim() !== key) return { ok: false, reason: "key file contents do not match" };
  return { ok: true, key };
}

export async function waitForRelease(fetchImpl, origin, sha, { attempts = 10, delayMs = 30000, sleep }) {
  let seen = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await get(fetchImpl, `${origin}/api/version`);
      if (res.status === 200) { seen = (await res.json()).sha; if (seen === sha) return { ok: true }; }
    } catch { /* network blip: try again */ }
    if (i < attempts - 1) await sleep(delayMs);
  }
  return { ok: false, seen };
}

// Retry-After is either delay-seconds or an HTTP-date (RFC 9110). Returns ms to wait, or null if absent/invalid.
export function retryAfterMs(value, now = () => new Date()) {
  if (!value) return null;
  const v = value.trim();
  if (/^\d+$/.test(v)) return Number(v) * 1000;
  const at = Date.parse(v);
  return Number.isNaN(at) ? null : Math.max(0, at - now().getTime());
}

export async function submit(fetchImpl, endpoint, body, { sleep, now = () => new Date(), maxAttempts = 3, baseDelayMs = 5000 }) {
  let last = { status: 0, error: "not sent" };
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let res;
    try {
      res = await fetchImpl(endpoint, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify(body) });
    } catch (e) { last = { status: 0, error: `network: ${e.message}`, attempts: attempt }; }
    if (res) {
      if (res.status === 200 || res.status === 202) return { ok: true, status: res.status, attempts: attempt };
      last = { status: res.status, error: `HTTP ${res.status}`, attempts: attempt };
      if (!(res.status === 429 || res.status >= 500)) return { ok: false, retryable: false, ...last }; // 400/403/422: fix, don't hammer
    }
    if (attempt < maxAttempts) {
      const wait = retryAfterMs(res && res.headers.get("retry-after"), now);
      await sleep(wait != null ? Math.min(wait, 60000) : baseDelayMs * 3 ** (attempt - 1));
    }
  }
  return { ok: false, retryable: true, ...last };
}

// ---------- State --------------------------------------------------------------------------------------------
export function loadState(dir) {
  const f = join(dir, "manifest.json");
  if (!existsSync(f)) return null;
  return JSON.parse(readFileSync(f, "utf8"));
}
function readHistory(dir) {
  const f = join(dir, "history.jsonl");
  if (!existsSync(f)) return [];
  return readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
function save(dir, manifest, entry) {
  mkdirSync(dir, { recursive: true });
  if (manifest) writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  appendFileSync(join(dir, "history.jsonl"), JSON.stringify(entry) + "\n");
}

// ---------- Main ---------------------------------------------------------------------------------------------
export async function run(opts) {
  const {
    mode, sha, environment, deploymentId = null, stateDir, config,
    fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => new Date(),
    log = console.log, releaseWait = {},
  } = opts;
  const origin = config.origin;
  const entry = { time: now().toISOString(), mode, sha, deploymentId, environment };
  const done = (status, extra = {}, manifest = null) => {
    Object.assign(entry, { status }, extra);
    if (stateDir && mode !== "off" && status !== "skipped-preview") save(stateDir, manifest, entry);
    log(`indexnow: ${status}${extra.count != null ? ` (${extra.count} URL${extra.count === 1 ? "" : "s"})` : ""}${extra.error ? `: ${extra.error}` : ""}`);
    return entry;
  };

  if (mode !== "dry-run" && mode !== "live") { log("indexnow: off (set INDEXNOW_MODE to dry-run or live)"); return { status: "off" }; }
  if (origin !== CANONICAL_ORIGIN) return done("error", { error: `origin must be ${CANONICAL_ORIGIN}`, failed: true });
  if (!/^production\b/i.test(environment || "")) { log(`indexnow: skipped, environment "${environment}" is not production`); return { status: "skipped-preview" }; }
  if (!/^[0-9a-f]{40}$/.test(sha || "")) return done("error", { error: "a full commit sha is required", failed: true });

  const release = await waitForRelease(fetchImpl, origin, sha, { sleep, ...releaseWait });
  if (!release.ok) {
    // Superseded or never promoted: the manifest is untouched, so the next production run picks the changes up.
    return done("skipped-not-live", { error: `production serves ${release.seen ? release.seen.slice(0, 7) : "unknown"}, not ${sha.slice(0, 7)}` });
  }

  const prev = loadState(stateDir);
  const smRes = await get(fetchImpl, `${origin}/sitemap.xml`);
  if (smRes.status !== 200) return done("error", { error: `sitemap status ${smRes.status}`, failed: true });
  const listed = parseSitemap(await smRes.text(), origin);
  if (listed.length === 0) return done("error", { error: "sitemap lists no canonical URLs", failed: true });

  const pages = {};
  const ineligible = [];
  for (const url of listed) {
    let r;
    try { r = await checkEligible(fetchImpl, url); } catch (e) { r = { ok: false, reason: `fetch failed: ${e.message}` }; }
    if (r.ok) pages[url] = r.hash; else ineligible.push({ url, reason: r.reason });
  }
  const t = entry.time;
  const nextPages = (base) => Object.fromEntries(Object.entries(pages).map(([u, h]) => [u, base?.[u]?.hash === h ? base[u] : { hash: h, changed: t }]));

  if (!prev) {
    const manifest = { origin, sha, updated: t, pages: nextPages(null), pending: [] };
    return done("baseline", { count: 0, tracked: Object.keys(pages).length, ineligible }, manifest);
  }

  const added = [], updated = [], removed = [], unclassified = [];
  for (const [u, h] of Object.entries(pages)) {
    if (!prev.pages[u]) added.push(u); else if (prev.pages[u].hash !== h) updated.push(u);
  }
  const keepPrev = {};
  const classified = new Set((config.removedUrls || []).map((u) => normalizeUrl(u, origin)).filter(Boolean));
  for (const u of Object.keys(prev.pages)) {
    if (pages[u]) continue;
    if (listed.includes(u)) { keepPrev[u] = prev.pages[u]; continue; }  // still listed but failing checks: hold
    if (!classified.has(u)) { unclassified.push(u); keepPrev[u] = prev.pages[u]; continue; }
    let r; try { r = await checkRemoved(fetchImpl, u, origin); } catch (e) { r = { ok: false, reason: e.message }; }
    if (r.ok) removed.push(u); else { unclassified.push(`${u} (${r.reason})`); keepPrev[u] = prev.pages[u]; }
  }

  const urlList = [...new Set([...added, ...updated, ...removed, ...(prev.pending || [])])].sort();
  const manifest = { origin, sha, updated: t, pages: { ...keepPrev, ...nextPages(prev.pages) }, pending: [] };
  const detail = { added, updated, removed, retried: prev.pending || [], unclassified, ineligible };
  if (unclassified.length) log(`::warning::indexnow: ${unclassified.length} URL(s) left the sitemap without being listed in removedUrls: ${unclassified.join(", ")}`);
  if (ineligible.length) log(`::warning::indexnow: ${ineligible.length} sitemap URL(s) not indexable: ${ineligible.map((i) => `${i.url} (${i.reason})`).join(", ")}`);

  if (urlList.length === 0) return done("no-changes", { count: 0, ...detail }, manifest);

  const dedupeKey = sha256(`${sha}|${urlList.join("\n")}`);
  const history = readHistory(stateDir);
  if (history.some((h) => h.dedupeKey === dedupeKey && (h.status === "received" || h.status === "accepted"))) {
    return done("duplicate", { count: urlList.length, dedupeKey }, null);
  }

  const key = await checkKeyFile(fetchImpl, origin, config.keyFile);
  if (mode === "dry-run") {
    log(`indexnow: dry-run would submit:\n  ${urlList.join("\n  ")}`);
    // Nothing was sent, so keep these URLs pending: live mode submits them later instead of losing them.
    return done("dry-run", { count: urlList.length, urls: urlList, dedupeKey, keyFile: key.ok ? "ok" : key.reason, ...detail }, { ...manifest, pending: urlList });
  }
  if (!key.ok) {
    return done("key-unavailable", { count: urlList.length, urls: urlList, error: key.reason, failed: true, ...detail }, { ...manifest, pending: urlList });
  }

  const results = [];
  for (let i = 0; i < urlList.length; i += MAX_BATCH) {
    const batch = urlList.slice(i, i + MAX_BATCH);
    const host = new URL(origin).host;
    results.push({ batch, ...(await submit(fetchImpl, config.endpoint, { host, key: key.key, keyLocation: `${origin}/${config.keyFile}`, urlList: batch }, { sleep, now })) });
  }
  const failedUrls = results.filter((r) => !r.ok).flatMap((r) => r.batch);
  const statuses = results.map((r) => r.status);
  if (failedUrls.length === 0) {
    const status = statuses.every((s) => s === 200) ? "received" : "accepted";
    return done(status, { count: urlList.length, urls: urlList, httpStatus: statuses, attempts: results.map((r) => r.attempts), dedupeKey, ...detail }, manifest);
  }
  const bad = results.find((r) => !r.ok);
  return done("failed", {
    count: urlList.length, urls: urlList, httpStatus: statuses, error: bad.error, retryable: bad.retryable, failed: true, dedupeKey,
    hint: bad.status === 403 ? "key not valid for host: check the key file" : bad.status === 422 ? "URLs do not belong to the host or key mismatch" : bad.status === 400 ? "bad request format" : undefined, ...detail,
  }, { ...manifest, pending: failedUrls });
}

// ---------- CLI ----------------------------------------------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
  const config = JSON.parse(readFileSync(join(HERE, "config.json"), "utf8"));
  const result = await run({
    mode: arg("mode") || process.env.INDEXNOW_MODE || "off",
    sha: arg("sha"), environment: arg("environment"), deploymentId: arg("deployment-id") || null,
    stateDir: arg("state-dir") || ".indexnow-state", config,
  });
  process.exitCode = result.failed ? 1 : 0;
}
