import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /speeding — keyword-matched SKAG landing page (template for the other ticket
// types). Point the "speeding ticket" SKAG's final URL here.
const page = TICKET_PAGES.speeding;

export const metadata: Metadata = ticketMetadata(page);

export default function SpeedingPage() {
  return <TicketLanding page={page} />;
}
