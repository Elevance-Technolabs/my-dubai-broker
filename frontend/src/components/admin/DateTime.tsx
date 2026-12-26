import { fmtDateTime, fmtGst } from "@/lib/utils/format";

/** A date and time for narrow cells: the line can break between the two, never inside one. */
export function DateTime({ value, gst }: { value?: string | Date | null; gst?: boolean }) {
  const [date, time] = (gst ? fmtGst(value) : fmtDateTime(value)).split(", ");
  return (
    <>
      <span className="whitespace-nowrap">{time ? `${date},` : date}</span>{" "}
      {time && <span className="whitespace-nowrap">{time}</span>}
    </>
  );
}
