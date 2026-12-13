import RichText from "./RichText";

// Article questions as native <details>: open and close without JavaScript, and the
// answers are in the server HTML (matching articleFaqNode in lib/seo.ts).
export default function ArticleFaq({ faqs }: { faqs: { q: string; a: string }[] }) {
  if (!faqs.length) return null;
  return (
    <section aria-labelledby="faq" className="mt-14">
      <h2 id="faq" className="font-display text-3xl uppercase tracking-wide text-white">Common questions</h2>
      <div className="mt-5 divide-y divide-white/10 border-y border-white/10">
        {faqs.map(({ q, a }) => (
          <details key={q} className="group py-4">
            <summary className="cursor-pointer list-none text-[16px] font-semibold text-white marker:hidden">
              <span className="mr-3 inline-block text-gold transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              {q}
            </summary>
            <p className="mt-3 pl-7 text-[15px] leading-relaxed text-white/70"><RichText text={a} /></p>
          </details>
        ))}
      </div>
    </section>
  );
}
