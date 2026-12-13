import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /disobey-sign — keyword-matched SKAG landing page. Point the disobey-sign
// SKAG's final URL here.
const page = TICKET_PAGES["disobey-sign"];

export const metadata: Metadata = ticketMetadata(page);

export default function DisobeySignPage() {
  return <TicketLanding page={page} />;
}
