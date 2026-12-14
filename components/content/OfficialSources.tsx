import type { OfficialSource } from "@/lib/publishing";

// The official legislation and government or court guidance the page relies on.
export default function OfficialSources({ sources }: { sources: OfficialSource[] }) {
  if (!sources.length) return null;
  return (
    <section aria-labelledby="sources" className="mt-14 border-t border-white/10 pt-8">
      <h2 id="sources" className="font-display text-2xl uppercase tracking-wide text-white">Official sources</h2>
      <ul className="mt-4 space-y-2 text-[14px] leading-relaxed text-white/65">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} rel="noopener" target="_blank" className="text-white/85 underline decoration-white/25 underline-offset-2 hover:text-gold">
              {s.title}
            </a>
            <span className="text-white/45"> · {s.publisher}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[12px] text-white/40">
        General information about Ontario law, not legal advice for your situation.
      </p>
    </section>
  );
}
