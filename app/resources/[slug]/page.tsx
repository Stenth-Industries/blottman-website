import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleLayout from "@/components/content/ArticleLayout";
import { findPublishedArticle, publishedArticles } from "@/lib/articles";
import { BUSINESS_NAME } from "@/lib/content";
import { LESLIE, PEOPLE } from "@/lib/people";
import { articleFaqNode, articleNodes, breadcrumbNode, ldGraph, pageMetadata, personId, BUSINESS_ID } from "@/lib/seo";

// Only approved articles are built; any other slug is a 404 (dynamicParams = false).
export const dynamicParams = false;
export function generateStaticParams() {
  return publishedArticles().map((a) => ({ slug: a.slug }));
}

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const a = findPublishedArticle(params.slug);
  if (!a) notFound();
  return pageMetadata({ path: `/resources/${a.slug}`, title: `${a.metaTitle} | ${BUSINESS_NAME}`, description: a.metaDescription });
}

export default function ArticlePage({ params }: Props) {
  const a = findPublishedArticle(params.slug);
  if (!a || a.publication.status !== "approved") notFound();
  const { approval } = a.publication;
  const path = `/resources/${a.slug}`;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Resources", path: "/resources" }, { name: a.title, path }];
  const reviewer = Object.values(PEOPLE).find((p) => p.name === approval.reviewedBy);
  const ld = ldGraph([
    ...articleNodes({
      path,
      title: a.title,
      description: a.metaDescription,
      publishedOn: a.publishedOn,
      updatedOn: a.updatedOn,
      author: { "@id": a.author === "business" ? BUSINESS_ID : personId(PEOPLE[a.author]?.path ?? LESLIE.path) },
      reviewer: { name: approval.reviewedBy, "@id": reviewer ? personId(reviewer.path) : undefined },
      reviewedOn: approval.reviewedOn,
      sources: a.sources,
    }),
    breadcrumbNode(path, crumbs),
    ...(a.faqs.length ? [articleFaqNode(path, a.faqs)] : []),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <ArticleLayout article={a} crumbs={crumbs} />
    </>
  );
}
