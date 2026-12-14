import type { Metadata } from "next";
import Footer from "@/components/Footer";
import QuoteForm from "@/components/QuoteForm";
import Breadcrumbs from "@/components/content/Breadcrumbs";
import { FEES, FEES_NOTE } from "@/lib/fees";
import { BUSINESS_NAME } from "@/lib/content";
import { breadcrumbNode, ldGraph, pageMetadata } from "@/lib/seo";
import { requirePublished } from "@/lib/gate";

const PATH = "/fees";
const CRUMBS = [{ name: "Home", path: "/" }, { name: "Fees", path: PATH }];

export function generateMetadata(): Metadata {
  requirePublished(PATH);
  return pageMetadata({
    path: PATH,
    title: `Traffic Ticket Defence Fees | ${BUSINESS_NAME}`,
    description: "What traffic ticket defence costs at Blottman Legal Services, and exactly what each fee includes.",
  });
}

// Real, approved prices only (lib/fees.ts). Draft (404) until Leslie approves them.
export default function Fees() {
  requirePublished(PATH);
  if (!FEES.length) throw new Error("/fees approved with no approved fees");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldGraph([breadcrumbNode(PATH, CRUMBS)]) }} />
      <main className="bg-ink text-white">
        <div className="section max-w-3xl py-14 sm:py-20">
          <Breadcrumbs crumbs={CRUMBS} />
          <h1 className="h-section mt-6 text-white">Our <span className="text-gold-sheen">fees</span></h1>
          <div className="mt-10 space-y-4">
            {FEES.map((f) => (
              <section key={f.service} className="rounded-2xl border border-white/10 bg-ink-soft p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl uppercase tracking-wide text-white">{f.service}</h2>
                  <p className="text-xl font-semibold text-gold">{f.price}</p>
                </div>
                {f.includes.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] text-white/70">{f.includes.map((i) => <li key={i}>{i}</li>)}</ul>
                )}
                {f.excludes.length > 0 && (
                  <p className="mt-3 text-[13px] text-white/50">Not included: {f.excludes.join("; ")}</p>
                )}
              </section>
            ))}
          </div>
          <div className="mt-8 space-y-2 text-[14px] text-white/60">{FEES_NOTE.map((n) => <p key={n}>{n}</p>)}</div>
        </div>
      </main>
      <QuoteForm />
      <Footer />
    </>
  );
}
