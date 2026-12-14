import { notFound } from "next/navigation";
import { FEES, FEES_NOTE } from "@/lib/fees";
import { LESLIE } from "@/lib/people";
import { GATED_PAGES, isPublished, type Gated, type GatedPath } from "@/lib/publishing";

// The content each gated page publishes, as hashed into its approval (contentSha256).
// Pages whose legal or factual text matters keep that text in data (people.ts, fees.ts) so it
// is covered here. The hub and free-case-review pages carry no legal text of their own.
const PAGE_CONTENT: Record<GatedPath, () => unknown> = {
  "/about/leslie-rivas": () => LESLIE,
  "/resources": () => "resources hub: lists approved articles only",
  "/fees": () => ({ FEES, FEES_NOTE }),
  "/free-case-review": () => "free case review: process steps and the existing quote form",
};

export const isPagePublished = (path: GatedPath, today?: Date): boolean =>
  isPublished(path, GATED_PAGES[path] as Gated, today, PAGE_CONTENT[path]());

export const isGatedPath = (path: string): path is GatedPath => path in GATED_PAGES;

// Call at the top of a gated page (and its generateMetadata). A draft returns a real 404.
export function requirePublished(path: GatedPath): void {
  if (!isPagePublished(path)) notFound();
}
