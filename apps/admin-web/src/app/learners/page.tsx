"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type ActiveEnrolment = {
  id: string;
  status: string;
  courseId: string;
  courseTitle: string;
  currentWeek: number;
  currentLesson: number;
};

type LearnerSummary = {
  id: string;
  msisdn: string;
  fullName: string;
  userType: string;
  status: string;
  whatsappOptedIn: boolean;
  registrationChannel: string;
  countyId: number | null;
  countyName: string | null;
  createdAt: string;
  activeEnrolment: ActiveEnrolment | null;
};

type LearnersListResponse = {
  page: number;
  pageSize: number;
  total: number;
  users: LearnerSummary[];
};

type LearnerDetail = {
  user: {
    id: string;
    msisdn: string;
    fullName: string;
    userType: string;
    status: string;
    whatsappOptedIn: boolean;
    isVerified: boolean;
    registrationChannel: string;
    countyName: string | null;
    subcountyName: string | null;
    wardName: string | null;
    createdAt: string;
  };
  enrolments: Array<{
    id: string;
    status: string;
    courseTitle: string;
    courseSlug: string;
    currentWeek: number;
    currentLesson: number;
  }>;
  progress: {
    lessonsDelivered: number;
    lessonsConfirmed: number;
    quizAttempts: number;
  };
  consents: Array<{
    id: string;
    consentType: string;
    policyVersion: string;
    channel: string;
    grantedAt: string;
  }>;
  certificates: Array<{
    id: string;
    certificateCode: string;
    courseTitle: string;
    issuedAt: string;
  }>;
};

export default function LearnersPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [enrolmentStatus, setEnrolmentStatus] = useState("");
  const [countyId, setCountyId] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<LearnersListResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<LearnerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", "25");
      if (q.trim()) params.set("q", q.trim());
      if (status) params.set("status", status);
      if (enrolmentStatus) params.set("enrolmentStatus", enrolmentStatus);
      if (countyId.trim()) params.set("countyId", countyId.trim());
      const data = await apiFetch<LearnersListResponse>(`/v1/admin/users?${params.toString()}`);
      setList(data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
      setList(null);
    } finally {
      setBusy(false);
    }
  }, [page, q, status, enrolmentStatus, countyId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<LearnerDetail>(`/v1/admin/users/${selectedId}`);
        if (!cancelled) setDetail(data);
      } catch (e) {
        if (!cancelled) {
          setDetail(null);
          setError(e instanceof Error ? e.message : "Detail load failed");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const totalPages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Learners</h1>
        <p className="mt-1 text-sm text-stone-600">
          Search and open a learner for progress + consents.
        </p>
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (page !== 1) setPage(1);
          else void loadList();
        }}
      >
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          Search
          <input
            className="rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name or MSISDN"
          />
        </label>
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
            <option value="active">active</option>
            <option value="paused">paused</option>
            <option value="suspended">suspended</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          Enrolment
          <select
            className="rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={enrolmentStatus}
            onChange={(e) => {
              setEnrolmentStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Any</option>
            <option value="active">active</option>
            <option value="paused">paused</option>
            <option value="completed">completed</option>
            <option value="failed">failed</option>
            <option value="none">none</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          County ID
          <input
            className="w-24 rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={countyId}
            onChange={(e) => setCountyId(e.target.value)}
            placeholder="e.g. 1"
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

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="overflow-x-auto rounded border border-stone-200">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">MSISDN</th>
                <th className="px-3 py-2 font-medium">County</th>
                <th className="px-3 py-2 font-medium">Enrolment</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {(list?.users ?? []).map((u) => (
                <tr
                  key={u.id}
                  className={`cursor-pointer border-b border-stone-100 hover:bg-stone-50 ${
                    selectedId === u.id ? "bg-amber-50" : ""
                  }`}
                  onClick={() => setSelectedId(u.id)}
                >
                  <td className="px-3 py-2 font-medium text-stone-900">{u.fullName}</td>
                  <td className="px-3 py-2 font-mono text-xs">{u.msisdn}</td>
                  <td className="px-3 py-2">{u.countyName ?? "—"}</td>
                  <td className="px-3 py-2">
                    {u.activeEnrolment
                      ? `W${u.activeEnrolment.currentWeek} · ${u.activeEnrolment.courseTitle}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2">{u.status}</td>
                </tr>
              ))}
              {list && list.users.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-stone-500" colSpan={5}>
                    No learners match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          {list ? (
            <div className="flex items-center justify-between border-t border-stone-200 px-3 py-2 text-xs text-stone-600">
              <span>
                {list.total} total · page {list.page}/{totalPages}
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
        </div>

        <aside className="rounded border border-stone-200 p-4 text-sm">
          {!selectedId ? (
            <p className="text-stone-500">
              Select a learner to view enrolment, progress, and consents.
            </p>
          ) : !detail ? (
            <p className="text-stone-500">Loading detail…</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">{detail.user.fullName}</h2>
                <p className="font-mono text-xs text-stone-600">{detail.user.msisdn}</p>
                <p className="mt-1 text-xs text-stone-500">
                  {detail.user.userType} · {detail.user.status} ·{" "}
                  {detail.user.countyName ?? "No county"}
                  {detail.user.whatsappOptedIn ? " · WA opted-in" : ""}
                </p>
              </div>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Progress
                </h3>
                <ul className="mt-1 space-y-0.5 text-stone-800">
                  <li>Lessons delivered: {detail.progress.lessonsDelivered}</li>
                  <li>Lessons confirmed: {detail.progress.lessonsConfirmed}</li>
                  <li>Quiz attempts: {detail.progress.quizAttempts}</li>
                </ul>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Enrolments
                </h3>
                {detail.enrolments.length === 0 ? (
                  <p className="mt-1 text-stone-500">None</p>
                ) : (
                  <ul className="mt-1 space-y-2">
                    {detail.enrolments.map((e) => (
                      <li key={e.id} className="rounded bg-stone-50 px-2 py-1.5">
                        <div className="font-medium">{e.courseTitle}</div>
                        <div className="text-xs text-stone-600">
                          {e.status} · week {e.currentWeek} · lesson {e.currentLesson}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Consents
                </h3>
                {detail.consents.length === 0 ? (
                  <p className="mt-1 text-stone-500">None recorded</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {detail.consents.map((c) => (
                      <li key={c.id} className="text-xs text-stone-700">
                        <span className="font-medium">{c.consentType}</span> · {c.channel} · v
                        {c.policyVersion} · {new Date(c.grantedAt).toLocaleDateString()}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {detail.certificates.length > 0 ? (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Certificates
                  </h3>
                  <ul className="mt-1 space-y-1 text-xs">
                    {detail.certificates.map((c) => (
                      <li key={c.id}>
                        {c.certificateCode} · {c.courseTitle}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
