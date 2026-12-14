import RichText from "./RichText";

export default function KeyTakeaways({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="takeaways" className="mt-10">
      <h2 id="takeaways" className="font-display text-2xl uppercase tracking-wide text-white">Key takeaways</h2>
      <ul className="mt-4 space-y-2.5 text-[15px] leading-relaxed text-white/75">
        {items.map((t) => (
          <li key={t} className="flex gap-3">
            <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
            <span><RichText text={t} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
