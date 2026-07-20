"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { readConsoleRole, getAccessToken } from "@/lib/session";

type AssignmentRow = {
  id: string;
  agentId: string;
  learnerId: string;
  assignedAt: string;
  assignedBy: string | null;
  active: boolean;
  agent: { id: string; fullName: string; msisdn: string; userType: string };
  learner: { id: string; fullName: string; msisdn: string; userType: string };
};

export default function CohortPage() {
  const role = readConsoleRole(getAccessToken());
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [agentId, setAgentId] = useState("");
  const [learnerId, setLearnerId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ assignments: AssignmentRow[] }>(
        "/v1/admin/agent-learners?active=true"
      );
      setRows(data.assignments);
    } catch (e) {
      setRows([]);
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role === "admin") {
      void load();
    } else {
      setLoading(false);
    }
  }, [load, role]);

  if (role === "field_agent") {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My cohort</h1>
        <p className="mt-2 text-sm text-stone-600">
          Your assigned learners appear under <strong>My learners</strong> and{" "}
          <strong>Risk triage</strong>. Ask an admin to change cohort membership.
        </p>
      </div>
    );
  }

  async function assign() {
    setMessage(null);
    setError(null);
    try {
      await apiFetch("/v1/admin/agent-learners", {
        method: "POST",
        body: JSON.stringify({ agentId: agentId.trim(), learnerId: learnerId.trim() }),
      });
      setMessage("Learner assigned to agent.");
      setLearnerId("");
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Assign failed"
      );
    }
  }

  async function deactivate(id: string) {
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/v1/admin/agent-learners/${id}`, { method: "DELETE" });
      setMessage("Assignment deactivated.");
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Deactivate failed"
      );
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Agent cohorts</h1>
      <p className="mt-1 text-sm text-stone-600">
        Assign learners to field agents (
        <code className="text-xs">POST /v1/admin/agent-learners</code>).
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Agent user id
          <input
            className="ml-2 w-72 border border-stone-300 px-2 py-1 font-mono text-xs"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            placeholder="field_agent user uuid"
          />
        </label>
        <label className="text-sm">
          Learner user id
          <input
            className="ml-2 w-72 border border-stone-300 px-2 py-1 font-mono text-xs"
            value={learnerId}
            onChange={(e) => setLearnerId(e.target.value)}
            placeholder="learner user uuid"
          />
        </label>
        <button
          type="button"
          onClick={() => void assign()}
          className="bg-emerald-800 px-3 py-1.5 text-sm text-white hover:bg-emerald-900"
        >
          Assign
        </button>
        <button
          type="button"
          onClick={() => void load()}
          className="border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
        >
          Refresh
        </button>
      </div>

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="mt-4 text-sm text-emerald-800">{message}</p> : null}
      {loading ? <p className="mt-4 text-sm text-stone-500">Loading…</p> : null}

      {!loading ? (
        <div className="mt-6 overflow-x-auto border border-stone-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2">Agent</th>
                <th className="px-3 py-2">Learner</th>
                <th className="px-3 py-2">Assigned</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-stone-500">
                    No active cohort assignments.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-t border-stone-100">
                    <td className="px-3 py-2">
                      <div>{r.agent.fullName}</div>
                      <div className="font-mono text-xs text-stone-500">{r.agent.msisdn}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div>{r.learner.fullName}</div>
                      <div className="font-mono text-xs text-stone-500">{r.learner.msisdn}</div>
                    </td>
                    <td className="px-3 py-2 text-xs text-stone-600">
                      {new Date(r.assignedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => void deactivate(r.id)}
                        className="border border-stone-300 px-2 py-1 text-xs hover:bg-stone-50"
                      >
                        Deactivate
                      </button>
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
