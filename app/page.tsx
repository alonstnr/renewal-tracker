import Link from "next/link";
import SetupNotice from "@/components/SetupNotice";
import {
  isAirtableConfigured,
  listEnrichedLicensesScoped,
  type EnrichedLicense,
} from "@/lib/airtable";
import { getCtx } from "@/lib/session";
import { formatDate, urgencyOf } from "@/lib/dates";

export const dynamic = "force-dynamic";

interface Kpi {
  label: string;
  count: number;
  className: string;
  href: string;
}

export default async function DashboardPage() {
  if (!isAirtableConfigured()) {
    return (
      <div className="space-y-6">
        <PageHeading />
        <SetupNotice />
      </div>
    );
  }

  const ctx = await getCtx();
  let licenses: EnrichedLicense[] = [];
  let error: string | null = null;
  try {
    if (ctx) licenses = await listEnrichedLicensesScoped(ctx);
  } catch (err) {
    error = (err as Error).message;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeading />
        <div className="card border-red-200 bg-red-50 p-6 text-sm text-red-800">
          Couldn’t load data from Airtable: {error}
        </div>
      </div>
    );
  }

  const withDates = licenses.filter((l) => l.nextDueDate);
  const buckets = withDates.map((l) => ({ l, u: urgencyOf(l.nextDueDate) }));

  const overdue = buckets.filter((b) => b.u.bucket === "overdue");
  const due30 = buckets.filter((b) => b.u.bucket === "due30");
  const due60 = buckets.filter((b) => b.u.bucket === "due60");
  const due90 = buckets.filter((b) => b.u.bucket === "due90");
  const active = licenses.filter((l) => l.status === "Active");

  const kpis: Kpi[] = [
    { label: "Overdue", count: overdue.length, className: "text-red-700", href: "/licenses" },
    { label: "Due ≤ 30 days", count: due30.length, className: "text-orange-700", href: "/licenses" },
    { label: "Due 31–60 days", count: due60.length, className: "text-amber-700", href: "/licenses" },
    { label: "Due 61–90 days", count: due90.length, className: "text-yellow-700", href: "/licenses" },
    { label: "Active licenses", count: active.length, className: "text-green-700", href: "/licenses" },
  ];

  // Upcoming list: everything with a date, soonest first (overdue at top).
  const upcoming = [...buckets].sort(
    (a, b) => (a.u.daysUntil ?? 0) - (b.u.daysUntil ?? 0)
  );

  return (
    <div className="space-y-8">
      <PageHeading />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="card p-4 transition hover:shadow-md">
            <div className={`text-3xl font-bold ${k.className}`}>{k.count}</div>
            <div className="mt-1 text-xs font-medium text-gray-500">{k.label}</div>
          </Link>
        ))}
      </div>

      <section className="card">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">Upcoming & overdue deadlines</h2>
          <Link href="/licenses" className="text-sm text-brand hover:underline">
            View all licenses →
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-gray-500">
            No deadlines yet. Add a business and track its requirements to get started.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-5 py-2 font-medium">Requirement</th>
                <th className="px-5 py-2 font-medium">Business</th>
                <th className="px-5 py-2 font-medium">Status</th>
                <th className="px-5 py-2 font-medium">Next due</th>
                <th className="px-5 py-2 font-medium">Urgency</th>
              </tr>
            </thead>
            <tbody>
              {upcoming.map(({ l, u }) => (
                <tr key={l.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link href={`/licenses/${l.id}`} className="font-medium text-gray-900 hover:text-brand">
                      {l.requirementName || l.name || "(license)"}
                    </Link>
                    {l.requirementCategory && (
                      <span className="ml-2 text-xs text-gray-400">{l.requirementCategory}</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-gray-600">{l.businessName || "—"}</td>
                  <td className="px-5 py-3 text-gray-600">{l.status || "—"}</td>
                  <td className="px-5 py-3 text-gray-600">{formatDate(l.nextDueDate)}</td>
                  <td className="px-5 py-3">
                    <span className={`pill ${u.badgeClass}`}>{u.label}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function PageHeading() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Compliance Dashboard</h1>
      <p className="mt-1 text-sm text-gray-500">
        Every license, permit, certification and filing deadline across your jurisdictions — in one place.
      </p>
    </div>
  );
}
