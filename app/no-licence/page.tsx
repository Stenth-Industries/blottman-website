import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /no-licence — keyword-matched SKAG landing page. Point the no-licence
// SKAG's final URL here.
const page = TICKET_PAGES["no-licence"];

export const metadata: Metadata = ticketMetadata(page);

export default function NoLicencePage() {
  return <TicketLanding page={page} />;
}
