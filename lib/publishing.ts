// ---------------------------------------------------------------------------
// Publication gate: the single source of truth for whether a content page is public.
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

export type ISODate = string; // YYYY-MM-DD

export type Approval = {
  /** Who approved publication, as a person's name (the client). */
  approvedBy: string;
  approvedOn: ISODate;
  /** The licensed professional who reviewed the substance, by name. */
  reviewedBy: string;
  reviewedOn: ISODate;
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

/** Every reason this entry may not be published. Empty for a draft or a complete approval. */
export function publicationProblems(entry: Gated, today: Date = new Date()): string[] {
  const p = entry.publication;
  if (p.status === "draft") return [];
  const problems: string[] = [];
  const a = p.approval;
  const todayIso = today.toISOString().slice(0, 10);

  for (const [field, name] of [["approvedBy", a.approvedBy], ["reviewedBy", a.reviewedBy]] as const) {
    const v = (name ?? "").trim();
    if (v.length < 3 || NOT_A_REVIEWER.test(v)) problems.push(`${field} must name a real person (got "${name ?? ""}")`);
  }
  for (const [field, d] of [["approvedOn", a.approvedOn], ["reviewedOn", a.reviewedOn]] as const) {
    if (!isIsoDate(d ?? "")) problems.push(`${field} must be a YYYY-MM-DD date (got "${d ?? ""}")`);
    else if (d > todayIso) problems.push(`${field} ${d} is in the future`);
  }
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

/** True only for an approved entry that passes every rule. Use this in routes and the sitemap. */
export function isPublished(label: string, entry: Gated, today?: Date): boolean {
  if (entry.publication.status !== "approved") return false;
  assertPublishable(label, entry, today);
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

export const isPagePublished = (path: GatedPath, today?: Date) => isPublished(path, GATED_PAGES[path] as Gated, today);
