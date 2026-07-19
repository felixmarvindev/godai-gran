"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { getAccessToken, getDispatchKey } from "@/lib/session";

type RiskCounts = { low: number; medium: number; high: number };

type RiskItem = {
  scoreId: string;
  enrolmentId: string;
  userId: string;
  msisdn: string;
  fullName: string;
  userStatus: string;
  countyId: number | null;
  countyName: string | null;
  level: "low" | "medium" | "high";
  score: number;
  inactiveDays: number | null;
  lastActivityAt: string | null;
  scoredAt: string;
  enrolmentStatus: string;
  courseTitle: string | null;
  currentWeek: number;
  currentLesson: number;
  agentNotes: string | null;
};

type RiskListResponse = {
  page: number;
  pageSize: number;
  total: number;
  counts: RiskCounts;
  items: RiskItem[];
};

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function levelClass(level: string): string {
  if (level === "high") return "bg-red-100 text-red-900";
  if (level === "medium") return "bg-amber-100 text-amber-900";
  return "bg-stone-100 text-stone-700";
}

export default function RiskQueuePage() {
  const [level, setLevel] = useState("medium,high");
  const [countyId, setCountyId] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<RiskListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", "25");
      if (level) params.set("level", level);
      if (countyId.trim()) params.set("countyId", countyId.trim());

      const res = await apiFetch<RiskListResponse>(`/v1/admin/risk-queue?${params.toString()}`);
      setList(res);
      const drafts: Record<string, string> = {};
      for (const item of res.items) {
        drafts[item.userId] = item.agentNotes ?? "";
      }
      setDraftNotes(drafts);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
      setList(null);
    } finally {
      setBusy(false);
    }
  }, [page, level, countyId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveNotes(userId: string) {
    setSavingId(userId);
    setMessage(null);
    setError(null);
    try {
      const notes = draftNotes[userId] ?? "";
      await apiFetch<{ userId: string; adminNotes: string | null }>(
        `/v1/admin/users/${userId}/notes`,
        {
          method: "PATCH",
          body: JSON.stringify({ adminNotes: notes.trim() === "" ? null : notes }),
        }
      );
      setMessage("Notes saved");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Save failed");
    } finally {
      setSavingId(null);
    }
  }

  async function exportCsv() {
    setError(null);
    setMessage(null);
    try {
      const params = new URLSearchParams();
      if (level) params.set("level", level);
      if (countyId.trim()) params.set("countyId", countyId.trim());

      const headers = new Headers();
      const token = getAccessToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      const dispatchKey = getDispatchKey();
      if (dispatchKey) headers.set("x-lesson-dispatch-key", dispatchKey);

      const res = await fetch(`/backend/v1/admin/risk-queue/export?${params.toString()}`, {
        headers,
      });
      if (!res.ok) {
        throw new Error(`Export failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gran-risk-queue-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage("CSV downloaded for field coordination");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    }
  }

  const totalPages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Risk triage</h1>
          <p className="mt-1 text-sm text-stone-600">
            Ranked at-risk learners from nightly engagement scores. Use CSV for Day 14/21 field
            outreach.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void exportCsv()}
          className="rounded bg-emerald-800 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-900"
        >
          Export CSV
        </button>
      </div>

      {list ? (
        <div className="flex flex-wrap gap-3 text-sm">
          <span className="rounded bg-red-100 px-2 py-1 text-red-900">High {list.counts.high}</span>
          <span className="rounded bg-amber-100 px-2 py-1 text-amber-900">
            Medium {list.counts.medium}
          </span>
          <span className="rounded bg-stone-100 px-2 py-1 text-stone-700">
            Low {list.counts.low}
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-stone-600">Levels</span>
          <select
            className="rounded border border-stone-300 bg-white px-2 py-1.5"
            value={level}
            onChange={(e) => {
              setPage(1);
              setLevel(e.target.value);
            }}
          >
            <option value="medium,high">Medium + high</option>
            <option value="high">High only</option>
            <option value="medium">Medium only</option>
            <option value="low,medium,high">All levels</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-stone-600">County ID</span>
          <input
            className="w-28 rounded border border-stone-300 px-2 py-1.5"
            value={countyId}
            onChange={(e) => {
              setPage(1);
              setCountyId(e.target.value);
            }}
            placeholder="optional"
          />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void load()}
          className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}

      <div className="overflow-x-auto rounded border border-stone-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-3 py-2">Score</th>
              <th className="px-3 py-2">Learner</th>
              <th className="px-3 py-2">County</th>
              <th className="px-3 py-2">Last activity</th>
              <th className="px-3 py-2">Progress</th>
              <th className="px-3 py-2">Agent notes</th>
            </tr>
          </thead>
          <tbody>
            {list?.items.map((item) => (
              <tr key={item.scoreId} className="border-b border-stone-100 align-top">
                <td className="px-3 py-2">
                  <div className="font-semibold tabular-nums">{item.score}</div>
                  <span
                    className={`mt-1 inline-block rounded px-1.5 py-0.5 text-xs ${levelClass(item.level)}`}
                  >
                    {item.level}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <div className="font-medium">{item.fullName}</div>
                  <div className="text-xs text-stone-500">{item.msisdn}</div>
                </td>
                <td className="px-3 py-2">{item.countyName ?? "—"}</td>
                <td className="px-3 py-2">
                  <div>{formatWhen(item.lastActivityAt)}</div>
                  <div className="text-xs text-stone-500">
                    {item.inactiveDays != null ? `${item.inactiveDays}d inactive` : "—"}
                  </div>
                </td>
                <td className="px-3 py-2 text-xs text-stone-600">
                  <div>{item.courseTitle ?? "—"}</div>
                  <div>
                    W{item.currentWeek} · L{item.currentLesson} · {item.enrolmentStatus}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <textarea
                    className="min-h-[4.5rem] w-56 rounded border border-stone-300 px-2 py-1 text-sm"
                    value={draftNotes[item.userId] ?? ""}
                    onChange={(e) =>
                      setDraftNotes((prev) => ({ ...prev, [item.userId]: e.target.value }))
                    }
                    placeholder="Call outcome, visit notes…"
                  />
                  <button
                    type="button"
                    disabled={savingId === item.userId}
                    onClick={() => void saveNotes(item.userId)}
                    className="mt-1 text-xs font-medium text-emerald-800 underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    {savingId === item.userId ? "Saving…" : "Save notes"}
                  </button>
                </td>
              </tr>
            ))}
            {!busy && list && list.items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-stone-500">
                  No learners in this risk band. Run nightly risk scoring or widen filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {list && list.total > 0 ? (
        <div className="flex items-center justify-between text-sm text-stone-600">
          <span>
            Page {list.page} of {totalPages} · {list.total} ranked
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || busy}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-stone-300 px-2 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || busy}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-stone-300 px-2 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
