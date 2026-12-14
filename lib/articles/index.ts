import { isPublished } from "@/lib/publishing";
import type { Article } from "./types";

// Article registry. Drafts are written and reviewed OUTSIDE this repo
// (docs repo content/articles/), and an article is added here in its own PR,
// once it carries Leslie's review and approval. Unapproved entries stay 404 anyway.
export const ARTICLES: Article[] = [];

export const publishedArticles = (today?: Date): Article[] =>
  ARTICLES.filter((a) => isPublished(`/resources/${a.slug}`, a, today, a));

export const findPublishedArticle = (slug: string): Article | undefined =>
  publishedArticles().find((a) => a.slug === slug);
