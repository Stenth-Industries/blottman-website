import type { Section } from "@/lib/articles/types";
import RichText from "./RichText";

// Article sections: paragraphs, lists and simple comparison tables. Server-rendered,
// so the full text is in the HTML and does not depend on any JavaScript chunk.
export default function ArticleBody({ sections }: { sections: Section[] }) {
  return (
    <div className="mt-12 space-y-12">
      {sections.map((s) => (
        <section key={s.heading}>
          <h2 className="font-display text-3xl uppercase tracking-wide text-white">{s.heading}</h2>
          <div className="mt-4 space-y-4 text-[16px] leading-relaxed text-white/75">
            {s.blocks.map((b, i) => {
              if (b.type === "p") return <p key={i}><RichText text={b.text} /></p>;
              if (b.type === "list") {
                const List = b.ordered ? "ol" : "ul";
                return (
                  <List key={i} className={`space-y-1.5 pl-5 ${b.ordered ? "list-decimal" : "list-disc"}`}>
                    {b.items.map((it) => <li key={it}><RichText text={it} /></li>)}
                  </List>
                );
              }
              return (
                <div key={i} className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full min-w-[480px] text-left text-[14px]">
                    <caption className="px-4 pt-3 text-left text-[12px] uppercase tracking-[0.16em] text-white/45">{b.caption}</caption>
                    <thead>
                      <tr className="border-b border-white/10 text-white">
                        {b.head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {b.rows.map((r, ri) => (
                        <tr key={ri} className="border-b border-white/5 last:border-0">
                          {r.map((c, ci) => (ci === 0
                            ? <th key={ci} scope="row" className="px-4 py-3 font-medium text-white/85"><RichText text={c} /></th>
                            : <td key={ci} className="px-4 py-3"><RichText text={c} /></td>))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
