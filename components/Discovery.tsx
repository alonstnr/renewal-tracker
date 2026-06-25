"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export interface DiscoveryItem {
  id: string;
  name: string;
  category?: string;
  jurisdictionName?: string;
  renewalFrequency?: string;
  typicalFee?: number;
  description?: string;
  sourceUrl?: string;
  sameState: boolean;
  alreadyTracked: boolean;
}

export default function Discovery({
  businessId,
  items,
}: {
  businessId: string;
  items: DiscoveryItem[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function track(requirementId: string) {
    setBusyId(requirementId);
    setError(null);
    try {
      const res = await fetch("/api/licenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessIds: [businessId],
          requirementIds: [requirementId],
          status: "Pending",
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to track");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-gray-500">
        No matching requirements in the dataset for this vertical yet. Add some in the{" "}
        <span className="font-medium">Regulatory Dataset</span>.
      </p>
    );
  }

  return (
    <div>
      {error && <p className="px-5 pt-3 text-sm text-red-600">{error}</p>}
      <ul className="divide-y divide-gray-50">
        {items.map((it) => (
          <li key={it.id} className="flex items-start justify-between gap-4 px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900">{it.name}</span>
                {it.category && (
                  <span className="pill bg-gray-100 text-gray-600">{it.category}</span>
                )}
                {it.sameState && (
                  <span className="pill bg-blue-100 text-blue-700">Your state</span>
                )}
              </div>
              <div className="mt-1 text-xs text-gray-500">
                {[
                  it.jurisdictionName,
                  it.renewalFrequency && it.renewalFrequency !== "None"
                    ? `Renews ${it.renewalFrequency.toLowerCase()}`
                    : null,
                  typeof it.typicalFee === "number" ? `~$${it.typicalFee}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              {it.description && (
                <p className="mt-1 max-w-xl text-xs text-gray-400">{it.description}</p>
              )}
            </div>
            <div className="shrink-0">
              {it.alreadyTracked ? (
                <span className="pill bg-green-100 text-green-700">Tracked ✓</span>
              ) : (
                <button
                  className="btn-secondary"
                  disabled={busyId === it.id}
                  onClick={() => track(it.id)}
                >
                  {busyId === it.id ? "Adding…" : "Track this"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
