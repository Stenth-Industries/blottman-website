# Publishing content pages and articles

Content pages: `/about/leslie-rivas`, `/resources`, `/fees`, `/free-case-review`, and articles at `/resources/<slug>`.
They are server-rendered, so their text is in the HTML and does not depend on any JavaScript file loading.

## The gate (`lib/publishing.ts`)

- Every page starts as `{ status: "draft" }`. A draft is a real **404**. It is not in the sitemap, so IndexNow never announces it.
- To publish, set `{ status: "approved", approval: { approvedBy, approvedOn, reviewedBy, reviewedOn } }`:
  - `reviewedBy` is the licensed professional who checked the substance, by name. "Stenth", "Claude", "TBD" and other placeholders are rejected.
  - Dates are `YYYY-MM-DD` and not in the future. Approval happens on or after the review date.
  - Legal content (`legal: true`) needs at least one official source on an allowed host (`OFFICIAL_SOURCE_HOSTS`).
- An approved entry that breaks a rule **fails the build**, so a half-filled approval never goes live.
- Some pages also refuse to build when approved without their content: the About page without Leslie's approved bio (`lib/people.ts`), `/fees` without approved prices (`lib/fees.ts`), and `/resources` without at least one published article.

## Adding an article

1. Drafts are written and reviewed in the docs repo (`E:\Blottman-law\content\articles\`), never in this repo.
2. Once Leslie has reviewed and approved it, add it to `ARTICLES` in `lib/articles/index.ts` (type: `lib/articles/types.ts`).
   Use one article per pull request.
3. Inline links use `[label](/internal-path)` only. Official sources go in `sources`.
4. Set `scopeNote: true` on topics near "pay my ticket" or courthouse searches. The note sends payers to ontario.ca, and the consultation prompt then appears only at the end.
5. Run `npm run check`, which covers the guardrails, gate tests, typecheck, build and the HTTP check that drafts return 404.

## Tests

- `npm run test:publishing`: unit tests for the gate rules, and static checks that every gated route calls the gate.
- `npm run check:publishing`: run after `next build`. It serves the build locally and confirms over HTTP that drafts return 404 and are not in the sitemap, that approved pages return 200 and are in it, that an unknown article returns 404, and that the 11 existing routes are unchanged.

Both run in CI (`.github/workflows/checks.yml`).

## Reuse

Articles reuse the existing `QuoteForm` (same `/api/lead`, same conversion dedupe), `FloatingActions`, `Footer` and the call number.
They add no new conversion actions and no lead popup.
