import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /no-insurance — keyword-matched SKAG landing page. Point the no-insurance
// SKAG's final URL here.
const page = TICKET_PAGES["no-insurance"];

export const metadata: Metadata = ticketMetadata(page);

export default function NoInsurancePage() {
  return <TicketLanding page={page} />;
}
