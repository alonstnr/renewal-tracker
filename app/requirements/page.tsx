import AccessDenied from "@/components/AccessDenied";
import RequirementsManager from "@/components/RequirementsManager";
import SetupNotice from "@/components/SetupNotice";
import { isAirtableConfigured, jurisdictions as jApi, requirements as rApi } from "@/lib/airtable";
import { getCtx, isAdminCtx } from "@/lib/session";
import type { Jurisdiction, Requirement } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function RequirementsPage() {
  if (!isAirtableConfigured()) return <SetupNotice />;

  const ctx = await getCtx();
  if (!isAdminCtx(ctx))
    return <AccessDenied message="The Regulatory Dataset is available to admins only." />;

  let requirements: Requirement[] = [];
  let jurisdictions: Jurisdiction[] = [];
  let error: string | null = null;
  try {
    [requirements, jurisdictions] = await Promise.all([rApi.list(), jApi.list()]);
  } catch (err) {
    error = (err as Error).message;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Regulatory Dataset</h1>
        <p className="mt-1 text-sm text-gray-500">
          The maintained corpus of licenses, permits, certifications and filings — the moat. This is what
          tells each business what it’s subject to.
        </p>
      </div>

      {error ? (
        <div className="card border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</div>
      ) : (
        <RequirementsManager requirements={requirements} jurisdictions={jurisdictions} />
      )}
    </div>
  );
}
