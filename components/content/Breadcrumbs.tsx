import Link from "next/link";

export type Crumb = { name: string; path: string };

// Visible breadcrumb trail. Pair with breadcrumbNode() from lib/seo.ts (same crumbs).
export default function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[12px] uppercase tracking-[0.18em] text-white/45">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {crumbs.map((c, i) => (
          <li key={c.path} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="text-white/70">{c.name}</span>
            ) : (
              <Link href={c.path} className="transition-colors hover:text-gold">{c.name}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
