import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /fail-to-stop — keyword-matched SKAG landing page. Point the fail-to-stop
// SKAG's final URL here.
const page = TICKET_PAGES["fail-to-stop"];

export const metadata: Metadata = ticketMetadata(page);

export default function FailToStopPage() {
  return <TicketLanding page={page} />;
}
