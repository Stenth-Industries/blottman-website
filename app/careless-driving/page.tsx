import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /careless-driving — keyword-matched SKAG landing page. Point the careless-driving
// SKAG's final URL here.
const page = TICKET_PAGES["careless-driving"];

export const metadata: Metadata = ticketMetadata(page);

export default function CarelessDrivingPage() {
  return <TicketLanding page={page} />;
}
