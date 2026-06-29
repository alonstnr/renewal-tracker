import Link from "next/link";
import { notFound } from "next/navigation";
import AccessDenied from "@/components/AccessDenied";
import Discovery, { type DiscoveryItem } from "@/components/Discovery";
import SetupNotice from "@/components/SetupNotice";
import {
  businesses,
  canAccessBusiness,
  isAirtableConfigured,
  jurisdictions as jurisdictionsApi,
  licenses as licensesApi,
  requirements as requirementsApi,
} from "@/lib/airtable";
import { getCtx } from "@/lib/session";
import { formatDate, urgencyOf } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function BusinessDetailPage({ params }: { params: { id: string } }) {
  if (!isAirtableConfigured()) return <SetupNotice />;

  const ctx = await getCtx();
  if (!ctx) notFound();

  const business = await businesses.get(params.id);
  if (!business) notFound();
  if (!(await canAccessBusiness(business, ctx)))
    return <AccessDenied message="This business belongs to another account." />;

  const [tracked, allRequirements, allJurisdictions] = await Promise.all([
    licensesApi.listForBusiness(params.id),
    requirementsApi.list(),
    jurisdictionsApi.list(),
  ]);

  const jurisdictionById = new Map(allJurisdictions.map((j) => [j.id, j]));
  const requirementById = new Map(allRequirements.map((r) => [r.id, r]));
  const trackedRequirementIds = new Set(tracked.flatMap((l) => l.requirementIds));

  // Discovery: requirements that apply to this business's vertical (or "General"),
  // ranked with same-state first, already-tracked shown as done.
  const discovery: DiscoveryItem[] = allRequirements
    .filter((r) => {
      if (!business.vertical) return true;
      return (
        r.appliesToVertical.includes(business.vertical) ||
        r.appliesToVertical.includes("General")
      );
    })
    .map((r) => {
      const jName = r.jurisdictionIds
        .map((id) => jurisdictionById.get(id)?.name)
        .filter(Boolean)
        .join(", ");
      const sameState =
        !!business.state &&
        r.jurisdictionIds.some((id) => jurisdictionById.get(id)?.state === business.state);
      return {
        id: r.id,
        name: r.name,
        category: r.category,
        jurisdictionName: jName || undefined,
        renewalFrequency: r.renewalFrequency,
        typicalFee: r.typicalFee,
        description: r.description,
        sourceUrl: r.sourceUrl,
        sameState,
        alreadyTracked: trackedRequirementIds.has(r.id),
      };
    })
    .sort((a, b) => Number(b.sameState) - Number(a.sameState) || a.name.localeCompare(b.name));

  return (
    <div className="space-y-8">
      <div>
        <Link href="/businesses" className="text-sm text-brand hover:underline">
          ← Businesses
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{business.name}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {[business.vertical, business.state, business.contactEmail].filter(Boolean).join(" · ") ||
            "—"}
        </p>
        {business.address && <p className="text-sm text-gray-400">{business.address}</p>}
      </div>

      {/* Tracked licenses */}
      <section className="card">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">Tracked licenses & deadlines</h2>
        </div>
        {tracked.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-500">
            Nothing tracked yet — use Discovery below to add the requirements this business is subject to.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-5 py-2 font-medium">Requirement</th>
                <th className="px-5 py-2 font-medium">Status</th>
                <th className="px-5 py-2 font-medium">Next due</th>
                <th className="px-5 py-2 font-medium">Urgency</th>
              </tr>
            </thead>
            <tbody>
              {tracked.map((l) => {
                const u = urgencyOf(l.nextDueDate);
                const reqName = l.requirementIds
                  .map((id) => requirementById.get(id)?.name)
                  .filter(Boolean)
                  .join(", ");
                return (
                  <tr key={l.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <Link href={`/licenses/${l.id}`} className="font-medium text-gray-900 hover:text-brand">
                        {reqName || l.name || "(license)"}
                      </Link>
                    </td>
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
        )}
      </section>

      {/* Discovery */}
      <section className="card">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">
            Discovery — what {business.vertical ? `a ${business.vertical}` : "this business"} business is subject to
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            From the maintained regulatory dataset. One click to start tracking a requirement.
          </p>
        </div>
        <Discovery businessId={business.id} items={discovery} />
      </section>
    </div>
  );
}
