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

export default async function LicensesPage() {
  if (!isAirtableConfigured()) return <SetupNotice />;

  const ctx = await getCtx();
  let list: EnrichedLicense[] = [];
  let error: string | null = null;
  try {
    if (ctx) list = await listEnrichedLicensesScoped(ctx);
  } catch (err) {
    error = (err as Error).message;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Licenses</h1>
        <p className="mt-1 text-sm text-gray-500">
          Every tracked license, permit, certification and filing — sorted by what’s due soonest.
        </p>
      </div>

      {error ? (
        <div className="card border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</div>
      ) : list.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">
          No licenses tracked yet. Open a business and use Discovery to add some.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-5 py-2 font-medium">Requirement</th>
                <th className="px-5 py-2 font-medium">Business</th>
                <th className="px-5 py-2 font-medium">Number</th>
                <th className="px-5 py-2 font-medium">Status</th>
                <th className="px-5 py-2 font-medium">Next due</th>
                <th className="px-5 py-2 font-medium">Urgency</th>
              </tr>
            </thead>
            <tbody>
              {list.map((l) => {
                const u = urgencyOf(l.nextDueDate);
                return (
                  <tr key={l.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <Link href={`/licenses/${l.id}`} className="font-medium text-gray-900 hover:text-brand">
                        {l.requirementName || l.name || "(license)"}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-gray-600">{l.businessName || "—"}</td>
                    <td className="px-5 py-3 text-gray-600">{l.licenseNumber || "—"}</td>
                    <td className="px-5 py-3 text-gray-600">{l.status || "—"}</td>
                    <td className="px-5 py-3 text-gray-600">{formatDate(l.nextDueDate)}</td>
                    <td className="px-5 py-3">
                      <span className={`pill ${u.badgeClass}`}>{u.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
