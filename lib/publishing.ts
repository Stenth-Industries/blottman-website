// ---------------------------------------------------------------------------
// Publication gate: the single source of truth for whether a content page is public.
//
// THIS REPOSITORY IS PUBLIC. Draft wording never goes in it, only approved text.
//
// Rules (agreed Dec 2026, see docs repo proposals/content-implementation-plan-2026-12-13.md):
// - Every new page and article starts as { status: "draft" }.
// - A draft is a genuine 404: its route calls notFound() and articles are left out of
//   generateStaticParams. It is never in the sitemap, so IndexNow never sees it.
// - "approved" needs a named approver, a named professional reviewer and both dates.
//   Legal content also needs at least one official source on an allowed host.
// - An "approved" entry that breaks a rule FAILS THE BUILD (assertPublishable throws),
//   so a half-filled approval can never go live quietly.
//
// No imports on purpose: scripts/publishing.test.mjs loads this file directly in Node.
// ---------------------------------------------------------------------------

import { createHash } from "node:crypto";

export type ISODate = string; // YYYY-MM-DD

export type Approval = {
  /** Who approved publication: a key of CLIENT_APPROVERS. */
  approvedBy: string;
  approvedOn: ISODate;
  /** The licensed professional who reviewed the substance: a key of LICENSED_REVIEWERS. */
  reviewedBy: string;
  reviewedOn: ISODate;
  /**
   * The signed approval itself, kept in the PRIVATE docs repo (content/approvals/...),
   * e.g. the returned review pack or the approving email saved as PDF. sha256 is the
   * file's hash, so the published page is tied to one specific, checkable document.
   * Names and dates alone are not an approval.
   */
  record: { ref: string; sha256: string };
  /**
   * SHA-256 of the exact content that was approved (contentHash() of the article or page
   * content). Any later edit changes the hash and the build fails until the page is
   * approved again, so a published page can never drift from what Leslie signed off.
   */
  contentSha256: string;
};

// People who may review legal substance: licensees on the Law Society of Ontario register.
// Add someone only after checking the register; licensedSince is from the register record.
export const LICENSED_REVIEWERS: Record<string, { name: string; lso: string; licensedSince: ISODate }> = {
  "leslie-rivas": { name: "Leslie Rivas", lso: "P19974", licensedSince: "2024-01-26" },
};

// People who may approve publication for the business.
export const CLIENT_APPROVERS: Record<string, { name: string }> = {
  "leslie-rivas": { name: "Leslie Rivas" },
};

export type Publication = { status: "draft" } | { status: "approved"; approval: Approval };

export type OfficialSource = {
  title: string;
  publisher: string;
  url: string;
};

export type Gated = {
  publication: Publication;
  /** True for anything that explains the law, penalties or procedure. */
  legal: boolean;
  sources: OfficialSource[];
};

// Primary or official sources only. Competitor and news sites are not authorities.
export const OFFICIAL_SOURCE_HOSTS = [
  "www.ontario.ca",
  "ontario.ca",
  "www.ontariocourts.ca",
  "lso.ca",
  "www.lso.ca",
  "lsodirectory.lso.ca",
  "www.canlii.org",
  "laws-lois.justice.gc.ca",
];

// Names that are not a licensed reviewer. Stenth and AI tools draft; they never review.
const NOT_A_REVIEWER = /^(tbd|todo|tbc|pending|n\/?a|none|stenth|claude|ai|chatgpt|gpt|draft|reviewer|placeholder)$/i;

const isIsoDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

function hostOf(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.hostname : null;
  } catch {
    return null;
  }
}

/** Deterministic JSON (sorted keys) so the hash depends only on content, not key order. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}

/** Fingerprint of approved content. Articles: the article without its `publication` field. */
export function contentHash(content: unknown): string {
  if (content && typeof content === "object" && !Array.isArray(content) && "publication" in (content as object)) {
    const { publication: _omit, ...rest } = content as Record<string, unknown>;
    content = rest;
  }
  return createHash("sha256").update(stable(content)).digest("hex");
}

/** Every reason this entry may not be published. Empty for a draft or a complete approval. */
export function publicationProblems(entry: Gated, today: Date = new Date()): string[] {
  const p = entry.publication;
  if (p.status === "draft") return [];
  const problems: string[] = [];
  const a = p.approval;
  const todayIso = today.toISOString().slice(0, 10);

  const reviewer = LICENSED_REVIEWERS[a.reviewedBy];
  if (!reviewer) problems.push(`reviewedBy "${a.reviewedBy ?? ""}" is not a licensed reviewer in LICENSED_REVIEWERS`);
  if (!CLIENT_APPROVERS[a.approvedBy]) problems.push(`approvedBy "${a.approvedBy ?? ""}" is not in CLIENT_APPROVERS`);
  if (NOT_A_REVIEWER.test((a.reviewedBy ?? "").trim())) problems.push("reviewedBy is a placeholder, not a person");
  const ref = a.record?.ref ?? "";
  if (!/^content\/approvals\/[A-Za-z0-9._\/-]+\.(pdf|eml|docx|md)$/.test(ref))
    problems.push(`record.ref must point to the signed approval in the private docs repo (content/approvals/...), got "${ref}"`);
  if (!/^[a-f0-9]{64}$/.test(a.record?.sha256 ?? "")) problems.push("record.sha256 must be the 64-character SHA-256 of the approval record");
  if (!/^[a-f0-9]{64}$/.test(a.contentSha256 ?? "")) problems.push("contentSha256 must be the 64-character contentHash() of the approved content");
  for (const [field, d] of [["approvedOn", a.approvedOn], ["reviewedOn", a.reviewedOn]] as const) {
    if (!isIsoDate(d ?? "")) problems.push(`${field} must be a YYYY-MM-DD date (got "${d ?? ""}")`);
    else if (d > todayIso) problems.push(`${field} ${d} is in the future`);
  }
  if (reviewer && isIsoDate(a.reviewedOn ?? "") && a.reviewedOn < reviewer.licensedSince)
    problems.push(`reviewedOn ${a.reviewedOn} is before the reviewer was licensed (${reviewer.licensedSince})`);
  if (isIsoDate(a.approvedOn ?? "") && isIsoDate(a.reviewedOn ?? "") && a.approvedOn < a.reviewedOn)
    problems.push("approvedOn is before reviewedOn: approval must follow the professional review");

  if (entry.legal && entry.sources.length === 0) problems.push("legal content needs at least one official source");
  for (const s of entry.sources) {
    const host = hostOf(s.url);
    if (!host) problems.push(`source is not an https URL: ${s.url}`);
    else if (entry.legal && !OFFICIAL_SOURCE_HOSTS.includes(host)) problems.push(`source host ${host} is not an official source`);
  }
  return problems;
}

/** Throws (failing the build) if an approved entry is incomplete. */
export function assertPublishable(label: string, entry: Gated, today?: Date): void {
  const problems = publicationProblems(entry, today);
  if (problems.length) throw new Error(`Publication gate: "${label}" is marked approved but cannot be published:\n- ${problems.join("\n- ")}`);
}

/**
 * True only for an approved entry that passes every rule AND whose content is unchanged since
 * approval. `content` is what the page shows (see lib/gate.ts and lib/articles). Throws, failing
 * the build, when approved content has changed: that needs a renewed approval.
 */
export function isPublished(label: string, entry: Gated, today?: Date, content?: unknown): boolean {
  if (entry.publication.status !== "approved") return false;
  assertPublishable(label, entry, today);
  if (content === undefined)
    throw new Error(`Publication gate: "${label}" is approved but no content was supplied to check against its approval.`);
  const now = contentHash(content);
  if (now !== entry.publication.approval.contentSha256)
    throw new Error(
      `Publication gate: "${label}" has changed since it was approved (approved ${entry.publication.approval.contentSha256.slice(0, 12)}, now ${now.slice(0, 12)}). ` +
        `Get a renewed review and approval, then record contentSha256 = ${now}.`,
    );
  return true;
}

// ---------------------------------------------------------------------------
// Fixed content pages. Flip one to approved only in the PR that ships its reviewed content.
// ---------------------------------------------------------------------------
export const GATED_PAGES = {
  "/about/leslie-rivas": { publication: { status: "draft" }, legal: false, sources: [] },
  "/resources": { publication: { status: "draft" }, legal: false, sources: [] },
  "/fees": { publication: { status: "draft" }, legal: false, sources: [] },
  "/free-case-review": { publication: { status: "draft" }, legal: false, sources: [] },
} satisfies Record<string, Gated>;

export type GatedPath = keyof typeof GATED_PAGES;

// Pages are checked with their content in lib/gate.ts (isPagePublished there).
