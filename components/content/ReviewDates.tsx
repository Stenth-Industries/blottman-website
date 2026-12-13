const fmt = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

// Published / updated / reviewed dates, as <time> elements.
export default function ReviewDates({ publishedOn, updatedOn, reviewedOn }: { publishedOn: string; updatedOn: string; reviewedOn: string }) {
  return (
    <p className="text-[13px] text-white/50">
      Published <time dateTime={publishedOn}>{fmt(publishedOn)}</time>
      {updatedOn !== publishedOn && <> · Updated <time dateTime={updatedOn}>{fmt(updatedOn)}</time></>}
      {" "}· Legal review <time dateTime={reviewedOn}>{fmt(reviewedOn)}</time>
    </p>
  );
}
