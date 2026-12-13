import type { Gated, ISODate, OfficialSource } from "@/lib/publishing";

// Article content model. Paragraph text may contain [label](/internal-path) links;
// components/content/RichText.tsx renders those and nothing else (no raw HTML).

export type Block =
  | { type: "p"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "table"; caption: string; head: string[]; rows: string[][] };

export type Section = { heading: string; blocks: Block[] };

export type Article = Gated & {
  slug: string;
  /** Visible H1. */
  title: string;
  metaTitle: string;
  metaDescription: string;
  /** Two to four sentences that answer the query directly, shown first. */
  directAnswer: string;
  keyTakeaways: string[];
  sections: Section[];
  faqs: { q: string; a: string }[];
  /** Existing service-page slugs (e.g. "careless-driving") linked as next steps. */
  related: string[];
  /** Show the pay/court scope note (topics near "pay my ticket" or courthouse intent). */
  scopeNote?: boolean;
  /** Who wrote it: the business, or a person id from lib/people.ts once she approves authorship. */
  author: "business" | string;
  publishedOn: ISODate;
  updatedOn: ISODate;
  sources: OfficialSource[];
};
