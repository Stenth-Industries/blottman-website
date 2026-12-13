import type { Metadata } from "next";
import TicketLanding from "@/components/TicketLanding";
import { TICKET_PAGES } from "@/lib/content";
import { ticketMetadata } from "@/lib/seo";

// /cell-phone — keyword-matched SKAG landing page. Point the cell-phone /
// distracted-driving SKAG's final URL here.
const page = TICKET_PAGES["cell-phone"];

export const metadata: Metadata = ticketMetadata(page);

export default function CellPhonePage() {
  return <TicketLanding page={page} />;
}
