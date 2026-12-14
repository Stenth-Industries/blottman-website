import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import Breadcrumbs from "@/components/content/Breadcrumbs";
import { publishedArticles } from "@/lib/articles";
import { BUSINESS_NAME } from "@/lib/content";
import { breadcrumbNode, ldGraph, pageMetadata } from "@/lib/seo";
import { requirePublished } from "@/lib/gate";

const PATH = "/resources";
const CRUMBS = [{ name: "Home", path: "/" }, { name: "Resources", path: PATH }];

export function generateMetadata(): Metadata {
  requirePublished(PATH);
  return pageMetadata({
    path: PATH,
    title: `Ontario Traffic Ticket Guides | ${BUSINESS_NAME}`,
    description: "Reviewed guides to Ontario traffic charges: demerit points, your options after a ticket and what happens in traffic court.",
  });
}

// Hub of APPROVED articles only (drafts are filtered out by publishedArticles()).
export default function Resources() {
  requirePublished(PATH);
  const articles = publishedArticles();
  if (!articles.length) throw new Error("/resources approved with no published articles");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldGraph([breadcrumbNode(PATH, CRUMBS)]) }} />
      <main className="bg-ink text-white">
        <div className="section max-w-3xl py-14 sm:py-20">
          <Breadcrumbs crumbs={CRUMBS} />
          <h1 className="h-section mt-6 text-white">Traffic ticket <span className="text-gold-sheen">guides</span></h1>
          <ul className="mt-10 space-y-4">
            {articles.map((a) => (
              <li key={a.slug}>
                <Link href={`/resources/${a.slug}`} className="card block p-6">
                  <span className="font-display text-2xl uppercase tracking-wide text-white">{a.title}</span>
                  <span className="mt-2 block text-[14px] text-white/60">{a.metaDescription}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}
