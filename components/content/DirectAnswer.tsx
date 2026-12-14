import RichText from "./RichText";

// The short answer, first thing under the heading. Written to be quotable on its own
// (search snippets and AI answers lift this paragraph).
export default function DirectAnswer({ text }: { text: string }) {
  return (
    <div className="mt-8 rounded-2xl border border-gold/30 bg-ink-soft p-6 sm:p-8">
      <p className="eyebrow">Short answer</p>
      <p className="mt-3 text-[17px] leading-relaxed text-white/90">
        <RichText text={text} />
      </p>
    </div>
  );
}
