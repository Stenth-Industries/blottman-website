import Link from "next/link";
import { TICKET_PAGES } from "@/lib/content";

// Next-step links to the existing charge pages. Unknown slugs are skipped, so a
// renamed page can never produce a broken link.
export default function RelatedServices({ slugs, heading = "Related charges we handle" }: { slugs: string[]; heading?: string }) {
  const pages = slugs.map((s) => TICKET_PAGES[s]).filter(Boolean);
  if (!pages.length) return null;
  return (
    <section aria-labelledby="related" className="mt-14">
      <h2 id="related" className="font-display text-2xl uppercase tracking-wide text-white">{heading}</h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {pages.map((p) => (
          <li key={p.slug}>
            <Link href={`/${p.slug}`} className="card block p-5">
              <span className="font-display text-lg uppercase tracking-wide text-white">{p.introEyebrow}</span>
              <span className="mt-1 block text-[13px] text-white/55">{p.metaDescription}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
