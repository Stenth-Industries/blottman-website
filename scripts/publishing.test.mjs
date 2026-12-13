// Publication gate tests. Run: npm run test:publishing (no network, no build needed).
// Loads lib/publishing.ts directly (Node type stripping), so the rules tested are the shipped rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publicationProblems, isPublished, assertPublishable, GATED_PAGES } from "../lib/publishing.ts";

const TODAY = new Date("2027-01-15T12:00:00Z");
const approved = (over = {}) => ({
  status: "approved",
  approval: { approvedBy: "Synthetic Client", approvedOn: "2027-01-10", reviewedBy: "Synthetic Reviewer", reviewedOn: "2027-01-09", ...over },
});
const SRC = [{ title: "Highway Traffic Act", publisher: "Government of Ontario", url: "https://www.ontario.ca/laws/statute/90h08" }];

test("a draft is never published and has no problems", () => {
  const e = { publication: { status: "draft" }, legal: true, sources: [] };
  assert.equal(isPublished("x", e, TODAY), false);
  assert.deepEqual(publicationProblems(e, TODAY), []);
});

test("a complete approval publishes", () => {
  assert.equal(isPublished("x", { publication: approved(), legal: true, sources: SRC }, TODAY), true);
});

test("approved legal content without official sources fails the build", () => {
  assert.throws(() => isPublished("x", { publication: approved(), legal: true, sources: [] }, TODAY), /official source/);
});

test("non-official or non-https sources are rejected for legal content", () => {
  const bad = [{ title: "Competitor", publisher: "x", url: "https://www.example-competitor.ca/guide" }, { title: "Plain", publisher: "x", url: "http://www.ontario.ca/laws" }];
  const p = publicationProblems({ publication: approved(), legal: true, sources: bad }, TODAY).join("\n");
  assert.match(p, /not an official source/);
  assert.match(p, /not an https URL/);
});

test("placeholder or non-licensed reviewers are rejected", () => {
  for (const name of ["TBD", "Stenth", "Claude", "pending", "", "AI"]) {
    assert.throws(() => assertPublishable("x", { publication: approved({ reviewedBy: name }), legal: false, sources: [] }, TODAY), /reviewedBy/, name);
  }
});

test("missing approver, bad or future dates, and approval before review are rejected", () => {
  const p = (over) => publicationProblems({ publication: approved(over), legal: false, sources: [] }, TODAY).join("\n");
  assert.match(p({ approvedBy: "" }), /approvedBy/);
  assert.match(p({ reviewedOn: "13/12/2026" }), /reviewedOn must be/);
  assert.match(p({ approvedOn: "2027-02-01" }), /in the future/);
  assert.match(p({ approvedOn: "2027-01-08" }), /before reviewedOn/);
});

test("every gated route calls the gate in both metadata and page", () => {
  const files = { "/about/leslie-rivas": "app/about/leslie-rivas/page.tsx", "/resources": "app/resources/page.tsx", "/fees": "app/fees/page.tsx", "/free-case-review": "app/free-case-review/page.tsx" };
  assert.deepEqual(Object.keys(files).sort(), Object.keys(GATED_PAGES).sort(), "a gated path has no route test");
  for (const [path, file] of Object.entries(files)) {
    const n = (readFileSync(file, "utf8").match(new RegExp(`requirePublished\\(PATH\\)`, "g")) || []).length;
    assert.ok(n >= 2, `${file} must call requirePublished(PATH) in generateMetadata and the page (found ${n})`);
    assert.match(readFileSync(file, "utf8"), new RegExp(`const PATH = "${path}"`));
  }
});

test("articles: only approved slugs are built, nothing else resolves", () => {
  const route = readFileSync("app/resources/[slug]/page.tsx", "utf8");
  assert.match(route, /export const dynamicParams = false/);
  assert.match(route, /publishedArticles\(\)\.map/);
  assert.match(readFileSync("lib/articles/index.ts", "utf8"), /isPublished\(/);
});

test("the sitemap only adds gated pages and articles through the gate", () => {
  const s = readFileSync("app/sitemap.ts", "utf8");
  assert.match(s, /isPublished\(path, entry\)/);
  assert.match(s, /publishedArticles\(\)/);
  assert.doesNotMatch(s, /about\/leslie-rivas|\/fees|free-case-review|"\/resources/);
});
