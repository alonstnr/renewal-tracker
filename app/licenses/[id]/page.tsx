import Link from "next/link";
import { notFound } from "next/navigation";
import AccessDenied from "@/components/AccessDenied";
import Checklist from "@/components/Checklist";
import LicenseEditor from "@/components/LicenseEditor";
import SetupNotice from "@/components/SetupNotice";
import {
  businesses as businessesApi,
  canAccessLicense,
  isAirtableConfigured,
  licenses as licensesApi,
  requirements as requirementsApi,
  tasks as tasksApi,
} from "@/lib/airtable";
import { getCtx } from "@/lib/session";
import { formatDate, urgencyOf } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function LicenseDetailPage({ params }: { params: { id: string } }) {
  if (!isAirtableConfigured()) return <SetupNotice />;

  const ctx = await getCtx();
  if (!ctx) notFound();

  const license = await licensesApi.get(params.id);
  if (!license) notFound();
  if (!(await canAccessLicense(license, ctx)))
    return <AccessDenied message="This license belongs to another account." />;

  const [tasks, requirement, business] = await Promise.all([
    tasksApi.listForLicense(license.id),
    license.requirementIds[0] ? requirementsApi.get(license.requirementIds[0]) : Promise.resolve(null),
    license.businessIds[0] ? businessesApi.get(license.businessIds[0]) : Promise.resolve(null),
  ]);

  const u = urgencyOf(license.nextDueDate);
  const title = requirement?.name || license.name || "License";

  return (
    <div className="space-y-8">
      <div>
        <Link href="/licenses" className="text-sm text-brand hover:underline">
          ← Licenses
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{title}</h1>
          <span className={`pill ${u.badgeClass}`}>{u.label}</span>
        </div>
        <p className="mt-1 text-sm text-gray-500">
          {business ? (
            <Link href={`/businesses/${business.id}`} className="hover:text-brand">
              {business.name}
            </Link>
          ) : (
            "—"
          )}
          {requirement?.category && <span className="text-gray-400"> · {requirement.category}</span>}
          <span className="text-gray-400"> · Next due {formatDate(license.nextDueDate)}</span>
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">License details</h2>
            <LicenseEditor license={license} />
          </section>

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Renewal checklist</h2>
            <Checklist licenseId={license.id} tasks={tasks} />
          </section>
        </div>

        <aside className="space-y-6">
          {requirement && (
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">From the regulatory dataset</h2>
              <dl className="space-y-2 text-sm">
                <Row label="Requirement" value={requirement.name} />
                <Row label="Category" value={requirement.category} />
                <Row
                  label="Renewal"
                  value={
                    requirement.renewalFrequency && requirement.renewalFrequency !== "None"
                      ? requirement.renewalFrequency
                      : "One-time"
                  }
                />
                <Row
                  label="Typical fee"
                  value={typeof requirement.typicalFee === "number" ? `$${requirement.typicalFee}` : undefined}
                />
                <Row
                  label="Lead time"
                  value={requirement.leadTimeDays ? `${requirement.leadTimeDays} days` : undefined}
                />
                <Row label="Last verified" value={formatDate(requirement.lastVerified)} />
              </dl>
              {requirement.description && (
                <p className="mt-3 text-xs text-gray-500">{requirement.description}</p>
              )}
              {requirement.sourceUrl && (
                <a
                  href={requirement.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block text-sm text-brand hover:underline"
                >
                  Official source →
                </a>
              )}
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-2 font-semibold">Documents</h2>
            {license.documents.length === 0 ? (
              <p className="text-xs text-gray-500">
                No documents attached. Attach license PDFs/certs to this record in Airtable (the{" "}
                <code className="rounded bg-gray-100 px-1">Documents</code> field). In-app upload is on
                the roadmap.
              </p>
            ) : (
              <ul className="space-y-1 text-sm">
                {license.documents.map((d, i) => (
                  <li key={d.id ?? i}>
                    <a href={d.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                      {d.filename || `Document ${i + 1}`}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-800">{value || "—"}</dd>
    </div>
  );
}
