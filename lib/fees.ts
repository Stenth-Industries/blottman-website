// Published fees. EMPTY until Leslie supplies and approves her actual prices and what
// each includes (HST, disbursements, court appearances). Never estimate or copy a
// competitor's range here. /fees stays draft (lib/publishing.ts) until this is filled.
export type FeeItem = {
  service: string;
  /** Exactly as approved, e.g. "$450 + HST". */
  price: string;
  includes: string[];
  excludes: string[];
};

export const FEES: FeeItem[] = [];
export const FEES_NOTE: string[] = [];
