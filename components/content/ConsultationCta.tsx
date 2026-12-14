import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/content";
import CtaButton from "@/components/CtaButton";

// In-article prompt. Points at the existing quote form (#quote, rendered once per page
// by ArticleLayout) and the existing call number, so the established lead and
// conversion tracking is reused unchanged. No new form, no new conversion action.
export default function ConsultationCta({ heading = "Want to know your options for this charge?" }: { heading?: string }) {
  return (
    <aside className="mt-12 rounded-2xl border border-white/10 bg-ink-soft p-6 sm:p-8">
      <p className="font-display text-2xl uppercase tracking-wide text-white">{heading}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-white/65">
        Send the details for a free case review. A licensed paralegal reads it and explains what can be done.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <CtaButton href="#quote">Free case review</CtaButton>
        <a href={`tel:${PHONE_TEL}`} className="text-[15px] font-semibold text-gold hover:text-gold-bright">
          Or call {PHONE_DISPLAY}
        </a>
      </div>
    </aside>
  );
}
