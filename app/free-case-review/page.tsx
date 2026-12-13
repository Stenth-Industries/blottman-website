import type { Metadata } from "next";
import Footer from "@/components/Footer";
import QuoteForm from "@/components/QuoteForm";
import Process from "@/components/Process";
import FloatingActions from "@/components/FloatingActions";
import Breadcrumbs from "@/components/content/Breadcrumbs";
import { BUSINESS_NAME } from "@/lib/content";
import { breadcrumbNode, ldGraph, pageMetadata } from "@/lib/seo";
import { requirePublished } from "@/lib/gate";

const PATH = "/free-case-review";
const CRUMBS = [{ name: "Home", path: "/" }, { name: "Free case review", path: PATH }];

export function generateMetadata(): Metadata {
  requirePublished(PATH);
  return pageMetadata({
    path: PATH,
    title: `Free Traffic Ticket Case Review | ${BUSINESS_NAME}`,
    description: "How the free case review works, what to have ready, and what happens after you send your charge details.",
  });
}

// Reuses the existing quote form and process steps (same lead route and tracking).
// Draft (404): it duplicates the homepage form until it has its own approved content
// (what to have ready, response times, conflict check, what the review does not include).
export default function FreeCaseReview() {
  requirePublished(PATH);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldGraph([breadcrumbNode(PATH, CRUMBS)]) }} />
      <main className="bg-ink text-white">
        <div className="section max-w-3xl pt-14 sm:pt-20">
          <Breadcrumbs crumbs={CRUMBS} />
          <h1 className="h-section mt-6 text-white">Free case <span className="text-gold-sheen">review</span></h1>
        </div>
        <Process />
      </main>
      <QuoteForm />
      <Footer />
      <FloatingActions />
    </>
  );
}
