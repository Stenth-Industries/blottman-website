import Link from "next/link";
import { BUSINESS_NAME } from "@/lib/content";
import type { Person } from "@/lib/people";
import { GATED_PAGES, isPublished, type Gated } from "@/lib/publishing";
import ReviewDates from "./ReviewDates";

// Who wrote it and which licensed professional reviewed it. The reviewer is shown by
// name with her Law Society record, so readers can check, and with a link to her
// profile only once that page is itself published (never a link to a 404).
const profileLive = (path: string) => {
  const entry = (GATED_PAGES as Record<string, Gated>)[path];
  return entry ? isPublished(path, entry) : false;
};
export default function Attribution({
  author,
  reviewer,
  reviewerName,
  publishedOn,
  updatedOn,
  reviewedOn,
}: {
  author: Person | null;
  reviewer: Person | null;
  reviewerName: string;
  publishedOn: string;
  updatedOn: string;
  reviewedOn: string;
}) {
  return (
    <div className="mt-6 space-y-1.5 border-y border-white/10 py-4 text-[14px] text-white/70">
      <p>
        Written by{" "}
        {author ? (profileLive(author.path) ? <Link href={author.path} className="text-white hover:text-gold">{author.name}</Link> : author.name) : BUSINESS_NAME}
      </p>
      <p>
        Reviewed by{" "}
        {reviewer ? (
          <>
            {profileLive(reviewer.path) ? <Link href={reviewer.path} className="text-white hover:text-gold">{reviewer.name}</Link> : reviewer.name}, {reviewer.jobTitle} (
            <a href={reviewer.licence.registerUrl} className="hover:text-gold" rel="noopener" target="_blank">
              {reviewer.licence.regulator} {reviewer.licence.number}
            </a>
            )
          </>
        ) : (
          reviewerName
        )}
      </p>
      <ReviewDates publishedOn={publishedOn} updatedOn={updatedOn} reviewedOn={reviewedOn} />
    </div>
  );
}
