"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatDate } from "@/lib/dates";
import {
  REQUIREMENT_CATEGORIES,
  RENEWAL_FREQUENCIES,
  VERTICALS,
} from "@/lib/schema";
import type { Jurisdiction, Requirement } from "@/lib/types";

interface Props {
  requirements: Requirement[];
  jurisdictions: Jurisdiction[];
}

const EMPTY = {
  name: "",
  category: "License",
  jurisdictionId: "",
  appliesToVertical: [] as string[],
  renewalFrequency: "Annual",
  typicalFee: "",
  leadTimeDays: "",
  description: "",
  sourceUrl: "",
};

export default function RequirementsManager({ requirements, jurisdictions }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const jurisdictionName = useMemo(
    () => new Map(jurisdictions.map((j) => [j.id, j.name])),
    [jurisdictions]
  );

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/requirements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          jurisdictionIds: form.jurisdictionId ? [form.jurisdictionId] : [],
          appliesToVertical: form.appliesToVertical,
          renewalFrequency: form.renewalFrequency,
          typicalFee: form.typicalFee ? Number(form.typicalFee) : undefined,
          leadTimeDays: form.leadTimeDays ? Number(form.leadTimeDays) : undefined,
          description: form.description || undefined,
          sourceUrl: form.sourceUrl || undefined,
          lastVerified: new Date().toISOString().slice(0, 10),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create");
      setForm(EMPTY);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Remove this requirement from the dataset?")) return;
    try {
      await fetch(`/api/requirements/${id}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function toggleVertical(v: string) {
    setForm((f) => ({
      ...f,
      appliesToVertical: f.appliesToVertical.includes(v)
        ? f.appliesToVertical.filter((x) => x !== v)
        : [...f.appliesToVertical, v],
    }));
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {!open && (
          <button className="btn-primary" onClick={() => setOpen(true)}>
            + Add requirement
          </button>
        )}
      </div>

      {open && (
        <form onSubmit={add} className="card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Name *</label>
              <input
                className="input"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {REQUIREMENT_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Jurisdiction</label>
              <select
                className="input"
                value={form.jurisdictionId}
                onChange={(e) => setForm({ ...form, jurisdictionId: e.target.value })}
              >
                <option value="">—</option>
                {jurisdictions.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Renewal frequency</label>
              <select
                className="input"
                value={form.renewalFrequency}
                onChange={(e) => setForm({ ...form, renewalFrequency: e.target.value })}
              >
                {RENEWAL_FREQUENCIES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Typical fee ($)</label>
                <input
                  type="number"
                  className="input"
                  value={form.typicalFee}
                  onChange={(e) => setForm({ ...form, typicalFee: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Lead time (days)</label>
                <input
                  type="number"
                  className="input"
                  value={form.leadTimeDays}
                  onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })}
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Applies to verticals</label>
              <div className="flex flex-wrap gap-2">
                {VERTICALS.map((v) => (
                  <button
                    type="button"
                    key={v}
                    onClick={() => toggleVertical(v)}
                    className={`pill border ${
                      form.appliesToVertical.includes(v)
                        ? "border-brand bg-brand text-white"
                        : "border-gray-300 bg-white text-gray-600"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Source URL</label>
              <input
                className="input"
                value={form.sourceUrl}
                onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <textarea
                className="input min-h-[70px]"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save requirement"}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && !open && <p className="text-sm text-red-600">{error}</p>}

      {requirements.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">
          The dataset is empty. Run <code className="rounded bg-gray-100 px-1">npm run setup:airtable</code>{" "}
          to seed sample data, or add a requirement above.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-5 py-2 font-medium">Requirement</th>
                <th className="px-5 py-2 font-medium">Category</th>
                <th className="px-5 py-2 font-medium">Jurisdiction</th>
                <th className="px-5 py-2 font-medium">Verticals</th>
                <th className="px-5 py-2 font-medium">Renewal</th>
                <th className="px-5 py-2 font-medium">Verified</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody>
              {requirements.map((r) => (
                <tr key={r.id} className="border-b border-gray-50 align-top hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900">{r.name}</div>
                    {r.sourceUrl && (
                      <a
                        href={r.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-brand hover:underline"
                      >
                        source
                      </a>
                    )}
                  </td>
                  <td className="px-5 py-3 text-gray-600">{r.category || "—"}</td>
                  <td className="px-5 py-3 text-gray-600">
                    {r.jurisdictionIds.map((id) => jurisdictionName.get(id)).filter(Boolean).join(", ") ||
                      "—"}
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-500">
                    {r.appliesToVertical.join(", ") || "—"}
                  </td>
                  <td className="px-5 py-3 text-gray-600">{r.renewalFrequency || "—"}</td>
                  <td className="px-5 py-3 text-gray-500">{formatDate(r.lastVerified)}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => remove(r.id)}
                      className="text-xs text-gray-300 hover:text-red-500"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
