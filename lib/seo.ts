import type { Metadata } from "next";
import { BUSINESS_NAME, FAQS, PHONE_TEL, type TicketPage } from "@/lib/content";

// ---------------------------------------------------------------------------
// One place for metadata defaults and structured data (JSON-LD).
//
// Entity model: a single LegalService with the stable id BUSINESS_ID, emitted once
// per page by app/layout.tsx. Every other node (WebSite, each page's FAQPage, each
// offence page's Service) points at it by "@id" instead of repeating the business,
// so Google sees one business across the whole site.
//
// Deliberately NOT here: aggregateRating / Review markup for our own business.
// Google treats self-serving review markup on a LocalBusiness as ineligible for
// review stars. The visible Google reviews section stays on the page.
// ---------------------------------------------------------------------------

export const SITE_URL = "https://blottman.ca";
export const SITE_TITLE = "Ontario Traffic Ticket Defence, Protect Your Record | Blottman Legal Services";
export const SITE_DESCRIPTION =
  "Fight speeding, careless, stunt driving and other Ontario traffic tickets. We work to protect your driving record and insurance rates. Free case review.";

export const BUSINESS_ID = `${SITE_URL}/#business`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

const ONTARIO = { "@type": "AdministrativeArea", name: "Ontario, Canada" };

// Absolute URL for a route, matching the canonical Next.js emits ("/" -> no trailing slash).
export const absUrl = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);

type Node = Record<string, unknown>;

export function ldGraph(nodes: Node[]) {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes });
}

// Sitewide: the business and the website. Rendered once, in app/layout.tsx.
export const businessGraph: Node[] = [
  {
    "@type": "LegalService",
    "@id": BUSINESS_ID,
    name: BUSINESS_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    telephone: PHONE_TEL,
    priceRange: "$$",
    areaServed: ONTARIO,
    address: { "@type": "PostalAddress", addressRegion: "ON", addressCountry: "CA" },
  },
  {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: BUSINESS_NAME,
    inLanguage: "en-CA",
    publisher: { "@id": BUSINESS_ID },
  },
];

// FAQPage for a route. Built from the same FAQS array components/Faq.tsx renders,
// so the markup always matches the visible questions and answers. Only use it on
// pages that render <Faq />.
export function faqNode(path: string): Node {
  const url = absUrl(path);
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    url,
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: FAQS.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

// The defence service an offence page is about. Name comes from the page's visible
// section label (introEyebrow), so it describes what the page actually shows.
export function serviceNode(page: TicketPage): Node {
  const url = absUrl(`/${page.slug}`);
  return {
    "@type": "Service",
    "@id": `${url}#service`,
    name: page.introEyebrow,
    serviceType: "Traffic ticket defence",
    url,
    provider: { "@id": BUSINESS_ID },
    areaServed: ONTARIO,
  };
}

const SOCIAL_IMAGE = { url: "/logo.png", alt: BUSINESS_NAME };

// Route-specific title, description, canonical, Open Graph and Twitter tags.
// Without an explicit openGraph/twitter block a page inherits the homepage's from
// app/layout.tsx (that is how /privacy ended up with og:url = the homepage).
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      siteName: BUSINESS_NAME,
      title,
      description,
      locale: "en_CA",
      images: [SOCIAL_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SOCIAL_IMAGE.url],
    },
  };
}

export const ticketMetadata = (page: TicketPage): Metadata =>
  pageMetadata({ path: `/${page.slug}`, title: page.metaTitle, description: page.metaDescription });
