import Link from "next/link";

// Renders article text. The only markup allowed is [label](/internal-path), which
// becomes a Next.js link. External links belong in OfficialSources, not inline.
// Anything else is plain text (React escapes it), so content can never inject HTML.
const LINK = /\[([^\]]+)\]\((\/[a-z0-9\-/#]*)\)/g;

export default function RichText({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  const re = new RegExp(LINK.source, "g");
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const i = m.index;
    if (i > last) out.push(text.slice(last, i));
    out.push(
      <Link key={i} href={m[2]} className="text-gold underline decoration-gold/40 underline-offset-2 hover:decoration-gold">
        {m[1]}
      </Link>,
    );
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
