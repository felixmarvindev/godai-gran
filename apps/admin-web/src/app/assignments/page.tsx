"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type AssignmentRow = {
  id: string;
  userId: string;
  msisdn: string | null;
  fullName: string | null;
  courseId: string;
  weekNumber: number;
  submittedAt: string | null;
};

export default function AssignmentsPage() {
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [weekNumber, setWeekNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = weekNumber ? `?weekNumber=${encodeURIComponent(weekNumber)}` : "";
      const data = await apiFetch<{ assignments: AssignmentRow[] }>(`/v1/admin/assignments${qs}`);
      setRows(data.assignments);
    } catch (e) {
      setRows([]);
      if (e instanceof ApiError) {
        setError(`${e.message} (${e.status})`);
      } else {
        setError(e instanceof Error ? e.message : "Load failed");
      }
    } finally {
      setLoading(false);
    }
  }, [weekNumber]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Assignments</h1>
      <p className="mt-1 text-sm text-stone-600">
        Submitted DONE assignments from <code className="text-xs">GET /v1/admin/assignments</code>
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Week
          <input
            className="ml-2 w-20 border border-stone-300 px-2 py-1"
            value={weekNumber}
            onChange={(e) => setWeekNumber(e.target.value)}
            placeholder="all"
            inputMode="numeric"
          />
        </label>
        <button
          type="button"
          onClick={() => void load()}
          className="bg-emerald-800 px-3 py-1.5 text-sm text-white hover:bg-emerald-900"
        >
          Refresh
        </button>
      </div>

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="mt-4 text-sm text-stone-500">Loading…</p> : null}

      {!loading && !error ? (
        <div className="mt-6 overflow-x-auto border border-stone-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2">Week</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">MSISDN</th>
                <th className="px-3 py-2">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-stone-500">
                    No submitted assignments.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-t border-stone-100">
                    <td className="px-3 py-2">{r.weekNumber}</td>
                    <td className="px-3 py-2">{r.fullName ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{r.msisdn ?? "—"}</td>
                    <td className="px-3 py-2 text-xs text-stone-600">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
