"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate } from "@/lib/dates";
import type { ChecklistTask } from "@/lib/types";

export default function Checklist({
  licenseId,
  tasks,
}: {
  licenseId: string;
  tasks: ChecklistTask[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, licenseIds: [licenseId], dueDate: dueDate || undefined }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to add");
      setTitle("");
      setDueDate("");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(task: ChecklistTask) {
    try {
      await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !task.done }),
      });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(task: ChecklistTask) {
    try {
      await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="space-y-3">
      {tasks.length === 0 ? (
        <p className="text-sm text-gray-500">No checklist items yet.</p>
      ) : (
        <ul className="space-y-1">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-gray-50">
              <input type="checkbox" checked={t.done} onChange={() => toggle(t)} className="h-4 w-4" />
              <span className={`flex-1 text-sm ${t.done ? "text-gray-400 line-through" : "text-gray-800"}`}>
                {t.title}
              </span>
              {t.dueDate && <span className="text-xs text-gray-400">{formatDate(t.dueDate)}</span>}
              <button
                onClick={() => remove(t)}
                className="text-xs text-gray-300 hover:text-red-500"
                aria-label="Delete task"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="flex flex-wrap items-end gap-2 border-t border-gray-100 pt-3">
        <div className="flex-1">
          <label className="label">New checklist item</label>
          <input
            className="input"
            placeholder="e.g. Gather renewal documents"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Due</label>
          <input
            type="date"
            className="input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        <button className="btn-secondary" disabled={busy}>
          {busy ? "Adding…" : "Add"}
        </button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
