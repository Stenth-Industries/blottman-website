# IndexNow notifications

After each successful **production** deployment, GitHub Actions (`.github/workflows/indexnow.yml`) tells
IndexNow (Bing and its partners) which canonical blottman.ca URLs are new, meaningfully changed or
intentionally removed. Google does not use IndexNow; the sitemap stays the main discovery path for every engine.

## How it decides what to send

| Step | Rule |
|---|---|
| Trigger | GitHub `deployment_status` = success for the Vercel **Production** environment. Preview deployments are skipped. |
| Release check | Waits (up to ~5 min) until `https://blottman.ca/api/version` serves the deployed commit. A deployment that never went live, or was superseded, is skipped and its changes are picked up by the next run. |
| Candidate URLs | Only `<loc>` entries in the live `https://blottman.ca/sitemap.xml`. Apex host only; no `www`, previews, query strings, fragments, `/api/`, `/_next/` or static files. |
| Indexable | Each URL must return `200`, have no `noindex` (meta or `X-Robots-Tag`) and be self-canonical. Otherwise it is logged as ineligible and not sent. |
| Changed | SHA-256 of the page's `<main>` text, links and image alt text plus title, description, canonical and JSON-LD. Header, footer, scripts and build ids are ignored, so a rebuild or a template-only change sends nothing. |
| New page | Add the route to `app/sitemap.ts`; it is sent on its first production deploy. |
| Removed page | Add its full URL to `removedUrls` in `scripts/indexnow/config.json` in the same PR that removes it. It is sent only once it answers `404`/`410` or a `301`/`308` to blottman.ca. A URL that leaves the sitemap without being listed raises a warning and is not sent. |
| First run | Records a baseline and sends nothing (no backfill of already-indexed pages). |

## Delivery

- One `POST https://api.indexnow.org/indexnow` with `host`, `key`, `keyLocation` and a deduplicated `urlList` (batches of at most 10,000).
- `200` = received, `202` = accepted pending key validation.
- `429`, `5xx` and network errors: up to 3 attempts with backoff (honours `Retry-After`, max 60 s).
- `400`, `403` and `422` are not retried; the history entry carries a hint.
- Failed URLs stay `pending` in the manifest and are included in the next run.
- Duplicate deliveries are ignored (dedupe key = commit + URL set). A failed run shows as a red workflow run (GitHub emails the repo admins); the site is never touched.

## Key

- Key file: `public/<key>.txt` (name in `scripts/indexnow/config.json`), served as plain text at `https://blottman.ca/<key>.txt`.
- The notifier verifies the file (status 200, `text/plain`, exact contents, no redirect) before every live submission.
- The key is public by design; it is never written to logs or history.
- To rotate: add a new file, update `keyFile`, deploy, then delete the old file.

## State and history

Branch `indexnow-state` (created by the first run; holds only JSON and a `vercel.json` that disables Vercel builds):

- `manifest.json`: the last published manifest (URL to content hash, plus pending retries).
- `history.jsonl`: one line per run (time, mode, commit, deployment id, status, HTTP status, URLs, warnings).

## Switch it on, off or re-run

| Action | How |
|---|---|
| Activate (dry-run first) | Repository variable `INDEXNOW_MODE` = `dry-run`. The next production deploy records the baseline; later deploys log what *would* be sent and keep those URLs pending, so the first live run sends them. |
| Go live (needs approval) | Change `INDEXNOW_MODE` to `live`. |
| Turn off | Delete the variable (or set `off`). The sitemap keeps working. |
| Retry pending / re-check now | Actions, IndexNow, *Run workflow* (uses whatever production serves). |
| Local dry-run (read-only) | `node scripts/indexnow/notify.mjs --mode dry-run --sha <full sha live on prod> --environment Production --state-dir ./tmp-state` |
| Tests (mocked, no network) | `npm run test:indexnow` |

To confirm a live receipt, check the run log and `history.jsonl`, then Bing Webmaster Tools, IndexNow.
URL Inspection, not the receipt, is the source of truth for index status.
