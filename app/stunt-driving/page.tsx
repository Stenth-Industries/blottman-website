import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /stunt-driving — keyword-matched SKAG landing page. Point the stunt-driving
// SKAG's final URL here.
const page = TICKET_PAGES["stunt-driving"];

export const metadata: Metadata = ticketMetadata(page);

export default function StuntDrivingPage() {
  return <TicketLanding page={page} />;
}
