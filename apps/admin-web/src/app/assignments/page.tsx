"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type ProofMedia = {
  id: string;
  kind: string;
  mimeType: string;
  url: string;
  byteSize: number;
  createdAt: string;
};

type AssignmentRow = {
  id: string;
  userId: string;
  msisdn: string | null;
  fullName: string | null;
  courseId: string;
  weekNumber: number;
  submittedAt: string | null;
  proofStatus: string;
  proofReviewedAt: string | null;
  proofReviewedBy: string | null;
  proofReviewNote: string | null;
  proofMedia: ProofMedia[];
};

function proofBadgeClass(status: string): string {
  if (status === "pending_review") return "bg-amber-100 text-amber-900";
  if (status === "approved") return "bg-emerald-100 text-emerald-900";
  if (status === "flagged") return "bg-red-100 text-red-900";
  return "bg-stone-100 text-stone-600";
}

export default function AssignmentsPage() {
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [weekNumber, setWeekNumber] = useState("");
  const [proofStatus, setProofStatus] = useState("pending_review");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (weekNumber) params.set("weekNumber", weekNumber);
      if (proofStatus) params.set("proofStatus", proofStatus);
      const qs = params.toString() ? `?${params.toString()}` : "";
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
  }, [weekNumber, proofStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(id: string, action: "approve" | "flag") {
    setActingId(id);
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/v1/admin/assignments/${id}/proof`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      setMessage(action === "approve" ? "Proof approved." : "Proof flagged.");
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Review failed"
      );
    } finally {
      setActingId(null);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Assignments</h1>
      <p className="mt-1 text-sm text-stone-600">
        DONE submissions and media proof review queue (
        <code className="text-xs">GET /v1/admin/assignments</code>)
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
        <label className="text-sm">
          Proof
          <select
            className="ml-2 border border-stone-300 px-2 py-1"
            value={proofStatus}
            onChange={(e) => setProofStatus(e.target.value)}
          >
            <option value="">all</option>
            <option value="pending_review">pending review</option>
            <option value="approved">approved</option>
            <option value="flagged">flagged</option>
            <option value="none">none (DONE only)</option>
          </select>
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
      {message ? <p className="mt-4 text-sm text-emerald-800">{message}</p> : null}
      {loading ? <p className="mt-4 text-sm text-stone-500">Loading…</p> : null}

      {!loading && !error ? (
        <div className="mt-6 overflow-x-auto border border-stone-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2">Week</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">MSISDN</th>
                <th className="px-3 py-2">Proof</th>
                <th className="px-3 py-2">Media</th>
                <th className="px-3 py-2">Submitted</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-stone-500">
                    No assignments match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-t border-stone-100 align-top">
                    <td className="px-3 py-2">{r.weekNumber}</td>
                    <td className="px-3 py-2">{r.fullName ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{r.msisdn ?? "—"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs ${proofBadgeClass(r.proofStatus)}`}
                      >
                        {r.proofStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {r.proofMedia.length === 0 ? (
                        <span className="text-stone-400">—</span>
                      ) : (
                        <ul className="space-y-1">
                          {r.proofMedia.map((m) => (
                            <li key={m.id}>
                              <a
                                href={m.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-emerald-800 underline"
                              >
                                {m.kind} ({m.mimeType})
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-stone-600">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : "—"}
                    </td>
                    <td className="px-3 py-2">
                      {r.proofStatus === "pending_review" ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actingId === r.id}
                            onClick={() => void review(r.id, "approve")}
                            className="bg-emerald-800 px-2 py-1 text-xs text-white hover:bg-emerald-900 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={actingId === r.id}
                            onClick={() => void review(r.id, "flag")}
                            className="border border-red-300 px-2 py-1 text-xs text-red-800 hover:bg-red-50 disabled:opacity-50"
                          >
                            Flag
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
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
