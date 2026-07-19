"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type OutboxCounts = { pending: number; sent: number; failed: number };

type OutboxItem = {
  id: string;
  msisdn: string;
  channel: string;
  templateId: string | null;
  status: string;
  attempts: number;
  createdAt: string;
  bodyPreview: string;
};

type OutboxListResponse = {
  page: number;
  pageSize: number;
  total: number;
  counts: OutboxCounts;
  items: OutboxItem[];
};

type DlqItem = {
  id: string;
  outboxId: string;
  error: string;
  failedAt: string;
  outbox: {
    msisdn: string;
    channel: string;
    templateId: string | null;
    status: string;
    attempts: number;
    bodyPreview: string;
  };
};

type DlqListResponse = {
  page: number;
  pageSize: number;
  total: number;
  items: DlqItem[];
};

export default function OutboxPage() {
  const [status, setStatus] = useState("");
  const [channel, setChannel] = useState("");
  const [msisdn, setMsisdn] = useState("");
  const [page, setPage] = useState(1);
  const [outbox, setOutbox] = useState<OutboxListResponse | null>(null);
  const [dlq, setDlq] = useState<DlqListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", "25");
      if (status) params.set("status", status);
      if (channel) params.set("channel", channel);
      if (msisdn.trim()) params.set("msisdn", msisdn.trim());

      const [outboxRes, dlqRes] = await Promise.all([
        apiFetch<OutboxListResponse>(`/v1/admin/outbox?${params.toString()}`),
        apiFetch<DlqListResponse>("/v1/admin/outbox/dlq?page=1&pageSize=25"),
      ]);
      setOutbox(outboxRes);
      setDlq(dlqRes);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
      setOutbox(null);
      setDlq(null);
    } finally {
      setBusy(false);
    }
  }, [page, status, channel, msisdn]);

  useEffect(() => {
    void load();
  }, [load]);

  async function retryDlq(dlqId: string) {
    setRetryingId(dlqId);
    setMessage(null);
    setError(null);
    try {
      const res = await apiFetch<{
        status: string;
        outboxId: string;
        retryStatus: string | null;
      }>(`/v1/admin/outbox/dlq/${dlqId}/retry`, { method: "POST" });
      setMessage(
        res.status === "already_retried"
          ? `Already retried → ${res.outboxId} (${res.retryStatus})`
          : `Retried → ${res.outboxId} (${res.retryStatus})`
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Retry failed");
    } finally {
      setRetryingId(null);
    }
  }

  const totalPages = outbox ? Math.max(1, Math.ceil(outbox.total / outbox.pageSize)) : 1;
  const counts = outbox?.counts ?? { pending: 0, sent: 0, failed: 0 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Outbox</h1>
        <p className="mt-1 text-sm text-stone-600">
          Notification outbox + DLQ triage. Failed sends are no longer invisible.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2">
          <div className="text-xs uppercase tracking-wide text-stone-500">Pending</div>
          <div className="text-2xl font-semibold">{counts.pending}</div>
        </div>
        <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2">
          <div className="text-xs uppercase tracking-wide text-stone-500">Sent</div>
          <div className="text-2xl font-semibold">{counts.sent}</div>
        </div>
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2">
          <div className="text-xs uppercase tracking-wide text-red-700">Failed</div>
          <div className="text-2xl font-semibold text-red-800">{counts.failed}</div>
        </div>
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (page !== 1) setPage(1);
          else void load();
        }}
      >
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          Status
          <select
            className="rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Any</option>
            <option value="pending">pending</option>
            <option value="sent">sent</option>
            <option value="failed">failed</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          Channel
          <select
            className="rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Any</option>
            <option value="sms">sms</option>
            <option value="whatsapp">whatsapp</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          MSISDN
          <input
            className="rounded border border-stone-300 px-2 py-1.5 font-mono text-sm"
            value={msisdn}
            onChange={(e) => setMsisdn(e.target.value)}
            placeholder="+254…"
          />
        </label>
        <button
          type="submit"
          className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
          disabled={busy}
        >
          {busy ? "Loading…" : "Apply"}
        </button>
      </form>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}

      <section className="overflow-x-auto rounded border border-stone-200">
        <div className="border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
          Outbox ({outbox?.total ?? 0})
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-3 py-2 font-medium">Created</th>
              <th className="px-3 py-2 font-medium">MSISDN</th>
              <th className="px-3 py-2 font-medium">Channel</th>
              <th className="px-3 py-2 font-medium">Template</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Attempts</th>
              <th className="px-3 py-2 font-medium">Preview</th>
            </tr>
          </thead>
          <tbody>
            {(outbox?.items ?? []).map((row) => (
              <tr key={row.id} className="border-b border-stone-100">
                <td className="px-3 py-2 text-xs text-stone-600">
                  {new Date(row.createdAt).toLocaleString()}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{row.msisdn}</td>
                <td className="px-3 py-2">{row.channel}</td>
                <td className="px-3 py-2 text-xs">{row.templateId ?? "—"}</td>
                <td className="px-3 py-2">{row.status}</td>
                <td className="px-3 py-2">{row.attempts}</td>
                <td className="max-w-xs truncate px-3 py-2 text-xs text-stone-600">
                  {row.bodyPreview}
                </td>
              </tr>
            ))}
            {outbox && outbox.items.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-stone-500" colSpan={7}>
                  No outbox rows match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        {outbox ? (
          <div className="flex items-center justify-between border-t border-stone-200 px-3 py-2 text-xs text-stone-600">
            <span>
              Page {outbox.page}/{totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded border border-stone-300 px-2 py-1 disabled:opacity-40"
                disabled={page <= 1 || busy}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <button
                type="button"
                className="rounded border border-stone-300 px-2 py-1 disabled:opacity-40"
                disabled={page >= totalPages || busy}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="overflow-x-auto rounded border border-red-200">
        <div className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-red-700">
          DLQ ({dlq?.total ?? 0})
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-red-100 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-3 py-2 font-medium">Failed</th>
              <th className="px-3 py-2 font-medium">MSISDN</th>
              <th className="px-3 py-2 font-medium">Channel</th>
              <th className="px-3 py-2 font-medium">Error</th>
              <th className="px-3 py-2 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {(dlq?.items ?? []).map((row) => (
              <tr key={row.id} className="border-b border-red-50">
                <td className="px-3 py-2 text-xs text-stone-600">
                  {new Date(row.failedAt).toLocaleString()}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{row.outbox.msisdn}</td>
                <td className="px-3 py-2">{row.outbox.channel}</td>
                <td className="max-w-md truncate px-3 py-2 text-xs text-red-800">{row.error}</td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    className="rounded border border-stone-300 px-2 py-1 text-xs disabled:opacity-40"
                    disabled={retryingId === row.id || busy}
                    onClick={() => void retryDlq(row.id)}
                  >
                    {retryingId === row.id ? "Retrying…" : "Retry"}
                  </button>
                </td>
              </tr>
            ))}
            {dlq && dlq.items.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-stone-500" colSpan={5}>
                  DLQ is empty.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
