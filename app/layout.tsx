import type { Metadata, Viewport } from "next";
import { Anton, Poppins } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import MotionProvider from "@/components/MotionProvider";
import { PHONE_DISPLAY } from "@/lib/content";
import { SITE_URL, SITE_TITLE, SITE_DESCRIPTION, businessGraph, ldGraph } from "@/lib/seo";
import { CHUNK_RECOVERY_SCRIPT } from "@/lib/chunk-recovery";
import "./globals.css";

// Business + website structured data (one stable @id for the business, referenced
// by every page's own nodes). Built in lib/seo.ts.
const businessLd = ldGraph(businessGraph);

// Anton ≈ the heavy condensed "Thunder" display face used on gardewilson.com.au
const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Blottman Legal Services",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_CA",
    images: [{ url: "/logo.png", alt: "Blottman Legal Services" }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/logo.png"],
  },
};

// Match the mobile browser chrome to the black theme (no white flash on load).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0c0c",
};

// Google tag (gtag.js) — loads only when NEXT_PUBLIC_GADS_ID is set, so dev/
// preview stay clean. Needed for the QuoteForm's Google Ads conversion to fire.
const GADS_ID = process.env.NEXT_PUBLIC_GADS_ID;
// "Calls From Website" number-swap label (AW-…/label). When set, gtag replaces
// the displayed PHONE_DISPLAY with a Google forwarding number for ad visitors so
// website calls ≥60s are tracked as conversions. Office line still rings normally.
const GADS_CALL_CONVERSION = process.env.NEXT_PUBLIC_GADS_CALL_CONVERSION;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${anton.variable} ${poppins.variable}`}>
      <head>
        {/* Must run before any Next.js chunk: recovers from a chunk that fails to load
            (one controlled reload, then the server-rendered page). lib/chunk-recovery.ts */}
        <script id="chunk-recovery" dangerouslySetInnerHTML={{ __html: CHUNK_RECOVERY_SCRIPT }} />
      </head>
      <body className="font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: businessLd }}
        />
        <MotionProvider>{children}</MotionProvider>
        <Analytics />
        {GADS_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GADS_ID}`} strategy="afterInteractive" />
            <Script id="gtag-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GADS_ID}');${
                GADS_CALL_CONVERSION
                  ? `\ngtag('config', '${GADS_CALL_CONVERSION}', { 'phone_conversion_number': '${PHONE_DISPLAY}' });`
                  : ""
              }`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
