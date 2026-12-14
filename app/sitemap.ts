import type { MetadataRoute } from "next";
import { GATED_PAGES, type GatedPath } from "@/lib/publishing";
import { isPagePublished } from "@/lib/gate";
import { publishedArticles } from "@/lib/articles";

const BASE = "https://blottman.ca";
const ROUTES = [
  "",
  "/speeding",
  "/careless-driving",
  "/stunt-driving",
  "/disobey-sign",
  "/no-insurance",
  "/driving-under-suspension",
  "/no-licence",
  "/cell-phone",
  "/fail-to-stop",
  "/privacy",
];

// Content pages and articles enter the sitemap ONLY when approved (lib/publishing.ts).
// IndexNow reads this sitemap, so a draft can never be announced either.
export default function sitemap(): MetadataRoute.Sitemap {
  const fixed = ROUTES.map((path) => ({
    url: `${BASE}${path}`,
    changeFrequency: "monthly" as const,
    priority: path === "" ? 1 : path === "/privacy" ? 0.3 : 0.8,
  }));
  const pages = (Object.keys(GATED_PAGES) as GatedPath[])
    .filter((path) => isPagePublished(path))
    .map((path) => ({ url: `${BASE}${path}`, changeFrequency: "monthly" as const, priority: 0.6 }));
  const articles = publishedArticles().map((a) => ({
    url: `${BASE}/resources/${a.slug}`,
    lastModified: a.updatedOn,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  return [...fixed, ...pages, ...articles];
}
