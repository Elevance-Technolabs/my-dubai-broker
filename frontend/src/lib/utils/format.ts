export const fmtDate = (v?: string | Date | null) =>
  v ? new Date(v).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (v?: string | Date | null) =>
  v
    ? new Date(v).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

/** Date and time in UAE time (GST, UTC+4), whatever the viewer's own time zone. */
export const fmtGst = (v?: string | Date | null) =>
  v
    ? `${new Date(v).toLocaleString("en-GB", {
        timeZone: "Asia/Dubai",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })} GST`
    : "—";

export const fmtNumber = (v?: number | null) => (v == null ? "—" : v.toLocaleString("en-US"));

/** 0–1 ratio as a percentage. */
export const fmtPercent = (v?: number | null, digits = 1) =>
  v == null ? "—" : `${(v * 100).toFixed(digits).replace(/\.0$/, "")}%`;

export const fmtMoney = (amount?: number | null, currency?: string | null, onRequest?: boolean) => {
  if (onRequest) return "On request";
  if (amount == null) return "—";
  return `${currency ?? "AED"} ${amount.toLocaleString("en-US")}`;
};

export const fmtMinutes = (v?: number | null) => {
  if (v == null) return "—";
  if (v < 60) return `${v} min`;
  const h = Math.floor(v / 60);
  if (h < 48) return `${h} h ${v % 60} min`;
  return `${Math.round(h / 24)} days`;
};

export const fmtAge = (hours?: number | null) => {
  if (hours == null) return "—";
  if (hours < 1) return "< 1 h";
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
};

/** "PENDING_REVIEW" → "Pending Review". */
export const humanize = (v?: string | null) =>
  v
    ? v
        .toLowerCase()
        .split(/[_\s]+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    : "—";
