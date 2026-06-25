/**
 * Due-date bucketing + urgency helpers shared by the dashboard and license views.
 */

export type UrgencyBucket = "overdue" | "due30" | "due60" | "due90" | "later" | "none";

export interface UrgencyInfo {
  bucket: UrgencyBucket;
  /** Whole days until due. Negative when overdue. Undefined when no date. */
  daysUntil?: number;
  label: string;
  /** Tailwind classes for a status pill. */
  badgeClass: string;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Midnight-normalised day difference so "today" reads as 0, not a few hours. */
export function daysUntil(dateIso?: string, now: Date = new Date()): number | undefined {
  if (!dateIso) return undefined;
  const due = new Date(dateIso);
  if (Number.isNaN(due.getTime())) return undefined;
  const a = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const b = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((a - b) / MS_PER_DAY);
}

export function urgencyOf(dateIso?: string, now: Date = new Date()): UrgencyInfo {
  const d = daysUntil(dateIso, now);

  if (d === undefined) {
    return { bucket: "none", label: "No date", badgeClass: "bg-gray-100 text-gray-600" };
  }
  if (d < 0) {
    return {
      bucket: "overdue",
      daysUntil: d,
      label: `Overdue ${Math.abs(d)}d`,
      badgeClass: "bg-red-100 text-red-800 ring-1 ring-red-300",
    };
  }
  if (d <= 30) {
    return {
      bucket: "due30",
      daysUntil: d,
      label: `Due in ${d}d`,
      badgeClass: "bg-orange-100 text-orange-800 ring-1 ring-orange-300",
    };
  }
  if (d <= 60) {
    return {
      bucket: "due60",
      daysUntil: d,
      label: `Due in ${d}d`,
      badgeClass: "bg-amber-100 text-amber-800 ring-1 ring-amber-300",
    };
  }
  if (d <= 90) {
    return {
      bucket: "due90",
      daysUntil: d,
      label: `Due in ${d}d`,
      badgeClass: "bg-yellow-100 text-yellow-800 ring-1 ring-yellow-300",
    };
  }
  return {
    bucket: "later",
    daysUntil: d,
    label: `Due in ${d}d`,
    badgeClass: "bg-green-100 text-green-800 ring-1 ring-green-300",
  };
}

export function formatDate(dateIso?: string): string {
  if (!dateIso) return "—";
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Add one renewal cycle to a date — used to suggest the next due date. */
export function addFrequency(dateIso: string, frequency?: string): string | undefined {
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return undefined;
  switch (frequency) {
    case "Monthly":
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
    case "Quarterly":
      d.setUTCMonth(d.getUTCMonth() + 3);
      break;
    case "Annual":
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      break;
    case "Biennial":
      d.setUTCFullYear(d.getUTCFullYear() + 2);
      break;
    default:
      return undefined;
  }
  return d.toISOString().slice(0, 10);
}
