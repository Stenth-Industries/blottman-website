// For topics near "pay my ticket" or courthouse searches: say plainly what we do and
// where to go instead, so people who only want to pay or find a court leave without
// calling. Deliberately no phone number or form here.
export default function ScopeNote() {
  return (
    <aside className="mt-8 rounded-2xl border border-white/10 p-5 text-[14px] leading-relaxed text-white/65">
      <p>
        <strong className="text-white/85">Only looking to pay a fine or find a court office?</strong>{" "}
        We do not process payments, and we do not handle parking tickets.{" "}
        Use the official{" "}
        <a href="https://www.ontario.ca/page/check-status-traffic-tickets-and-fines-online-or-request-meeting-resolve-your-case" rel="noopener" target="_blank" className="text-gold underline underline-offset-2">
          Ontario page for checking and paying tickets and fines
        </a>
        . We help drivers who want to dispute a charge.
      </p>
    </aside>
  );
}
