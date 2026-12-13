import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /driving-under-suspension — keyword-matched SKAG landing page. Point the
// driving-under-suspension SKAG's final URL here.
const page = TICKET_PAGES["driving-under-suspension"];

export const metadata: Metadata = ticketMetadata(page);

export default function DrivingUnderSuspensionPage() {
  return <TicketLanding page={page} />;
}
