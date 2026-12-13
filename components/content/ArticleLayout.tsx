import type { Article } from "@/lib/articles/types";
import { PEOPLE } from "@/lib/people";
import { LICENSED_REVIEWERS } from "@/lib/publishing";
import Footer from "@/components/Footer";
import QuoteForm from "@/components/QuoteForm";
import FloatingActions from "@/components/FloatingActions";
import Breadcrumbs, { type Crumb } from "./Breadcrumbs";
import DirectAnswer from "./DirectAnswer";
import KeyTakeaways from "./KeyTakeaways";
import Attribution from "./Attribution";
import ArticleBody from "./ArticleBody";
import ArticleFaq from "./ArticleFaq";
import OfficialSources from "./OfficialSources";
import RelatedServices from "./RelatedServices";
import ScopeNote from "./ScopeNote";
import ConsultationCta from "./ConsultationCta";

// One approved article. Order: answer first, then detail, then sources and next steps.
// On scope-note topics the consultation prompt appears only at the end, so readers who
// only want to pay a fine are not pushed toward a call.
export default function ArticleLayout({ article, crumbs }: { article: Article; crumbs: Crumb[] }) {
  if (article.publication.status !== "approved") throw new Error("ArticleLayout rendered an unapproved article");
  const { approval } = article.publication;
  const author = article.author === "business" ? null : PEOPLE[article.author] ?? null;
  const reviewer = PEOPLE[approval.reviewedBy] ?? null;

  return (
    <>
      <main className="bg-ink text-white">
        <article className="section max-w-3xl py-14 sm:py-20" data-reviewed-on={approval.reviewedOn}>
          <Breadcrumbs crumbs={crumbs} />
          <h1 className="h-section mt-6 text-white">{article.title}</h1>
          <Attribution
            author={author}
            reviewer={reviewer}
            reviewerName={LICENSED_REVIEWERS[approval.reviewedBy]?.name ?? approval.reviewedBy}
            publishedOn={article.publishedOn}
            updatedOn={article.updatedOn}
            reviewedOn={approval.reviewedOn}
          />
          <DirectAnswer text={article.directAnswer} />
          {article.scopeNote && <ScopeNote />}
          <KeyTakeaways items={article.keyTakeaways} />
          <ArticleBody sections={article.sections} />
          {!article.scopeNote && <ConsultationCta />}
          <ArticleFaq faqs={article.faqs} />
          <RelatedServices slugs={article.related} />
          <OfficialSources sources={article.sources} />
          {article.scopeNote && <ConsultationCta heading="Decided to dispute the charge?" />}
        </article>
      </main>
      <QuoteForm />
      <Footer />
      <FloatingActions />
    </>
  );
}
