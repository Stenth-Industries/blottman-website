import type { Metadata } from "next";
import Footer from "@/components/Footer";
import QuoteForm from "@/components/QuoteForm";
import Breadcrumbs from "@/components/content/Breadcrumbs";
import RelatedServices from "@/components/content/RelatedServices";
import { LESLIE } from "@/lib/people";
import { BUSINESS_NAME, TICKET_PAGES } from "@/lib/content";
import { breadcrumbNode, ldGraph, pageMetadata, personNode } from "@/lib/seo";
import { requirePublished } from "@/lib/gate";

const PATH = "/about/leslie-rivas";
const CRUMBS = [{ name: "Home", path: "/" }, { name: "About Leslie Rivas", path: PATH }];

export function generateMetadata(): Metadata {
  requirePublished(PATH);
  return pageMetadata({
    path: PATH,
    title: `Leslie Rivas, Licensed Paralegal | ${BUSINESS_NAME}`,
    description: `Leslie Rivas is a Law Society of Ontario licensed paralegal (${LESLIE.licence.number}) who defends Ontario traffic charges at ${BUSINESS_NAME}.`,
  });
}

// Leslie's profile. Facts come from lib/people.ts (verified against the LSO register);
// the bio is only her approved text. Draft (404) until approved in lib/publishing.ts.
export default function AboutLeslie() {
  requirePublished(PATH);
  if (!LESLIE.bio.length) throw new Error("About page approved without an approved bio");
  const since = new Date(`${LESLIE.licence.since}T12:00:00Z`).toLocaleDateString("en-CA", { year: "numeric", month: "long", timeZone: "UTC" });
  const ld = ldGraph([personNode(LESLIE, { profilePublished: true }), breadcrumbNode(PATH, CRUMBS)]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <main className="bg-ink text-white">
        <div className="section max-w-3xl py-14 sm:py-20">
          <Breadcrumbs crumbs={CRUMBS} />
          <h1 className="h-section mt-6 text-white">
            Leslie <span className="text-gold-sheen">Rivas</span>
          </h1>
          <p className="mt-3 text-[15px] uppercase tracking-[0.2em] text-white/55">{LESLIE.jobTitle} · {BUSINESS_NAME}</p>

          <dl className="mt-8 grid gap-4 rounded-2xl border border-white/10 bg-ink-soft p-6 text-[14px] sm:grid-cols-3">
            <div><dt className="text-white/45">Licence</dt><dd className="mt-1 text-white">{LESLIE.licence.className}</dd></div>
            <div><dt className="text-white/45">Law Society number</dt><dd className="mt-1 text-white">{LESLIE.licence.number}</dd></div>
            <div><dt className="text-white/45">Licensed since</dt><dd className="mt-1 text-white">{since}</dd></div>
            <div className="sm:col-span-3">
              <a href={LESLIE.licence.registerUrl} rel="noopener" target="_blank" className="text-gold underline underline-offset-2">
                Check this licence on the Law Society of Ontario register
              </a>
            </div>
          </dl>

          <div className="mt-10 space-y-4 text-[16px] leading-relaxed text-white/75">
            {LESLIE.bio.map((p) => <p key={p}>{p}</p>)}
          </div>

          <RelatedServices slugs={Object.keys(TICKET_PAGES)} heading="Charges Leslie defends" />
        </div>
      </main>
      <QuoteForm />
      <Footer />
    </>
  );
}
