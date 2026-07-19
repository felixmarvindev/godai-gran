"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type VerificationsResponse = {
  window: { from: string | null; to: string | null };
  totals: {
    all: number;
    found: number;
    notFound: number;
    bySource: { api: number; page: number; qr: number };
  };
  byCourse: Array<{ courseId: string; courseTitle: string | null; count: number }>;
  byCertificate: Array<{
    certificateCode: string;
    courseId: string | null;
    count: number;
  }>;
  byDay: Array<{
    day: string;
    count: number;
    bySource: { api: number; page: number; qr: number };
  }>;
};

export default function VerificationsPage() {
  const [data, setData] = useState<VerificationsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<VerificationsResponse>("/v1/admin/certificate-verifications");
      setData(res);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
      setData(null);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            Certificate verifications
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Demand signal for B2B verify — hits by source, course, and day (S9-09).
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void load()}
          className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Total hits" value={data.totals.all} />
            <Stat label="Found" value={data.totals.found} />
            <Stat label="Not found" value={data.totals.notFound} />
            <Stat
              label="By source"
              value={`API ${data.totals.bySource.api} · Page ${data.totals.bySource.page} · QR ${data.totals.bySource.qr}`}
            />
          </div>

          <section>
            <h2 className="text-sm font-semibold text-stone-800">By day</h2>
            {data.byDay.length === 0 ? (
              <p className="mt-2 text-sm text-stone-500">No verification hits yet.</p>
            ) : (
              <table className="mt-2 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 pr-3 font-medium">Day</th>
                    <th className="py-2 pr-3 font-medium">Total</th>
                    <th className="py-2 pr-3 font-medium">API</th>
                    <th className="py-2 pr-3 font-medium">Page</th>
                    <th className="py-2 font-medium">QR</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byDay.map((row) => (
                    <tr key={row.day} className="border-b border-stone-100">
                      <td className="py-2 pr-3 font-mono text-xs">{row.day}</td>
                      <td className="py-2 pr-3">{row.count}</td>
                      <td className="py-2 pr-3">{row.bySource.api}</td>
                      <td className="py-2 pr-3">{row.bySource.page}</td>
                      <td className="py-2">{row.bySource.qr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold text-stone-800">By course</h2>
              {data.byCourse.length === 0 ? (
                <p className="mt-2 text-sm text-stone-500">—</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {data.byCourse.map((row) => (
                    <li key={row.courseId} className="flex justify-between gap-3">
                      <span>{row.courseTitle ?? row.courseId}</span>
                      <span className="font-mono text-xs text-stone-600">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-stone-800">By certificate</h2>
              {data.byCertificate.length === 0 ? (
                <p className="mt-2 text-sm text-stone-500">—</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {data.byCertificate.slice(0, 20).map((row) => (
                    <li key={row.certificateCode} className="flex justify-between gap-3">
                      <span className="font-mono text-xs">{row.certificateCode}</span>
                      <span className="font-mono text-xs text-stone-600">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-stone-200 bg-white px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-stone-900">{value}</p>
    </div>
  );
}
