import Link from "next/link";
import NewBusinessForm from "@/components/NewBusinessForm";
import SetupNotice from "@/components/SetupNotice";
import { isAirtableConfigured, listBusinessesScoped } from "@/lib/airtable";
import { getCtx } from "@/lib/session";
import type { Business } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BusinessesPage() {
  if (!isAirtableConfigured()) {
    return <SetupNotice />;
  }

  const ctx = await getCtx();
  let list: Business[] = [];
  let error: string | null = null;
  try {
    if (ctx) list = await listBusinessesScoped(ctx);
  } catch (err) {
    error = (err as Error).message;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Businesses</h1>
          <p className="mt-1 text-sm text-gray-500">
            The entities you track compliance for. Open one to discover what it’s subject to.
          </p>
        </div>
        <NewBusinessForm />
      </div>

      {error ? (
        <div className="card border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</div>
      ) : list.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">
          No businesses yet. Add your first one to get started.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((b) => (
            <Link key={b.id} href={`/businesses/${b.id}`} className="card p-5 transition hover:shadow-md">
              <div className="font-semibold text-gray-900">{b.name}</div>
              <div className="mt-1 text-sm text-gray-500">
                {[b.vertical, b.state].filter(Boolean).join(" · ") || "—"}
              </div>
              {b.contactEmail && (
                <div className="mt-2 text-xs text-gray-400">{b.contactEmail}</div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
