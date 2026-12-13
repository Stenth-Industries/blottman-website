// People named on the site. ONLY independently verified facts belong here.
// Verified 2026-12-13 against the Law Society of Ontario public directory (record P19974).
// Bio, experience, memberships, photo use and anything else come from Leslie's signed-off
// review pack, never from guesses. The About page stays draft until then (lib/publishing.ts).

export type Person = {
  id: string;
  name: string;
  path: string;
  jobTitle: string;
  licence: { className: string; number: string; since: string; regulator: string; registerUrl: string };
  /** Approved bio paragraphs. Empty until Leslie approves the text. */
  bio: string[];
  /** Public profiles that belong to this person (regulator record first). */
  sameAs: string[];
};

export const LESLIE: Person = {
  id: "leslie-rivas",
  name: "Leslie Rivas",
  path: "/about/leslie-rivas",
  jobTitle: "Licensed Paralegal",
  licence: {
    className: "Paralegal (P1)",
    number: "P19974",
    since: "2024-01-26",
    regulator: "Law Society of Ontario",
    registerUrl: "https://lsodirectory.lso.ca/en-US/licensee-detail/?lawsocietynumber=P19974",
  },
  bio: [],
  sameAs: ["https://lsodirectory.lso.ca/en-US/licensee-detail/?lawsocietynumber=P19974"],
};

export const PEOPLE: Record<string, Person> = { [LESLIE.id]: LESLIE };
