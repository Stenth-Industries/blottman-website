import { notFound } from "next/navigation";
import { isPagePublished, type GatedPath } from "@/lib/publishing";

// Call at the top of a gated page (and its generateMetadata). A draft returns a real 404.
export function requirePublished(path: GatedPath): void {
  if (!isPagePublished(path)) notFound();
}
