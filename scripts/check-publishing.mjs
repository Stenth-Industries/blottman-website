// Post-build publication check: serves the production build locally and proves the gate
// holds over HTTP. Run after `next build`:  npm run check:publishing
// - every draft gated page returns a real 404 and is absent from the sitemap
// - every approved gated page returns 200 and is in the sitemap
// - an unknown /resources/<slug> returns 404
// - every /resources/* URL in the sitemap returns 200, self-canonical, with a legal review date
// - the 11 existing routes still return 200 and stay in the sitemap
// No network beyond localhost; no forms are submitted.
import { spawn } from "node:child_process";
import { GATED_PAGES, isPublished } from "../lib/publishing.ts";

const PORT = 3217;
const BASE = `http://127.0.0.1:${PORT}`;
const EXISTING = ["/", "/speeding", "/careless-driving", "/stunt-driving", "/disobey-sign", "/no-insurance",
  "/driving-under-suspension", "/no-licence", "/cell-phone", "/fail-to-stop", "/privacy"];

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "ignore", env: { ...process.env, NODE_ENV: "production" } });
const failures = [];
const expect = (ok, msg) => { if (!ok) failures.push(msg); };

try {
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    try { up = (await fetch(`${BASE}/api/version`)).ok; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  if (!up) throw new Error("next start did not come up on port " + PORT);

  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  const inSitemap = new Set([...sitemap.matchAll(/<loc>https:\/\/blottman\.ca([^<]*)<\/loc>/g)].map((m) => m[1] || "/"));

  for (const [path, entry] of Object.entries(GATED_PAGES)) {
    const res = await fetch(BASE + path, { redirect: "manual" });
    if (isPublished(path, entry)) {
      expect(res.status === 200, `${path} is approved but returned ${res.status}`);
      expect(inSitemap.has(path), `${path} is approved but missing from the sitemap`);
    } else {
      expect(res.status === 404, `${path} is a draft but returned ${res.status} (must be a real 404)`);
      expect(!inSitemap.has(path), `${path} is a draft but is in the sitemap`);
    }
  }

  const probe = await fetch(`${BASE}/resources/not-a-real-article-${Date.now()}`, { redirect: "manual" });
  expect(probe.status === 404, `unknown article slug returned ${probe.status}`);

  for (const path of [...inSitemap].filter((p) => p.startsWith("/resources/"))) {
    const res = await fetch(BASE + path);
    const html = await res.text();
    expect(res.status === 200, `sitemap article ${path} returned ${res.status}`);
    expect(html.includes(`<link rel="canonical" href="https://blottman.ca${path}"/>`), `${path} is not self-canonical`);
    expect(/data-reviewed-on="\d{4}-\d{2}-\d{2}"/.test(html), `${path} has no legal review date`);
  }

  for (const path of EXISTING) {
    const res = await fetch(BASE + path);
    expect(res.status === 200, `existing route ${path} returned ${res.status}`);
    expect(inSitemap.has(path), `existing route ${path} missing from the sitemap`);
  }
  console.log(`Sitemap URLs: ${inSitemap.size}. Gated pages: ${Object.keys(GATED_PAGES).length}.`);
} catch (e) {
  failures.push(String(e));
} finally {
  server.kill();
}

if (failures.length) {
  console.error("Publication check FAILED:\n- " + failures.join("\n- "));
  process.exit(1);
}
console.log("Publication check passed.");
