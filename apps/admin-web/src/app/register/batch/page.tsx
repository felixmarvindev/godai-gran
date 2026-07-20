"use client";

import { useState } from "react";
import Link from "next/link";
import { ApiError, apiFetch } from "@/lib/api";

type BatchResponse = {
  total: number;
  succeeded: number;
  failed: number;
  results: Array<
    | { index: number; ok: true; result: { userId: string; msisdn: string; fullName: string } }
    | { index: number; ok: false; error: string }
  >;
};

type Row = {
  msisdn: string;
  otp: string;
  fullName: string;
  nationalId: string;
  countyId: string;
  userType: string;
};

const emptyRow = (): Row => ({
  msisdn: "+254",
  otp: "",
  fullName: "",
  nationalId: "",
  countyId: "21",
  userType: "smallholder",
});

export default function BatchRegisterPage() {
  const [rows, setRows] = useState<Row[]>([emptyRow(), emptyRow(), emptyRow()]);
  const [consentAck, setConsentAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BatchResponse | null>(null);
  const [busy, setBusy] = useState(false);

  function updateRow(index: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function submit() {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      if (!consentAck) {
        throw new Error("Consent acknowledgement required for all learners");
      }
      const res = await apiFetch<BatchResponse>("/v1/console/assisted-register/batch", {
        method: "POST",
        body: JSON.stringify({
          learners: rows
            .filter((r) => r.msisdn.trim().length > 4 && r.otp.trim().length === 4)
            .map((r) => ({
              msisdn: r.msisdn.trim(),
              otp: r.otp.trim(),
              fullName: r.fullName.trim(),
              nationalId: r.nationalId.trim(),
              countyId: Number(r.countyId),
              userType: r.userType,
              whatsappOptedIn: true,
              consentAck: true,
            })),
        }),
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Batch failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Co-op batch registration</h1>
      <p className="mt-1 text-sm text-stone-600">
        Send OTP to each learner first (login-style or{" "}
        <Link href="/register" className="text-emerald-800 underline">
          single register
        </Link>
        ), then paste OTPs here. Partial success is allowed.
      </p>

      <div className="mt-6 space-y-3">
        {rows.map((row, index) => (
          <div
            key={index}
            className="grid gap-2 border border-stone-200 bg-white p-3 md:grid-cols-6"
          >
            <input
              className="border border-stone-300 px-2 py-1 font-mono text-xs"
              placeholder="MSISDN"
              value={row.msisdn}
              onChange={(e) => updateRow(index, { msisdn: e.target.value })}
            />
            <input
              className="border border-stone-300 px-2 py-1 font-mono text-xs"
              placeholder="OTP"
              value={row.otp}
              onChange={(e) => updateRow(index, { otp: e.target.value })}
            />
            <input
              className="border border-stone-300 px-2 py-1 text-xs"
              placeholder="Full name"
              value={row.fullName}
              onChange={(e) => updateRow(index, { fullName: e.target.value })}
            />
            <input
              className="border border-stone-300 px-2 py-1 font-mono text-xs"
              placeholder="National ID"
              value={row.nationalId}
              onChange={(e) => updateRow(index, { nationalId: e.target.value })}
            />
            <input
              className="border border-stone-300 px-2 py-1 text-xs"
              placeholder="County ID"
              value={row.countyId}
              onChange={(e) => updateRow(index, { countyId: e.target.value })}
            />
            <select
              className="border border-stone-300 px-2 py-1 text-xs"
              value={row.userType}
              onChange={(e) => updateRow(index, { userType: e.target.value })}
            >
              <option value="smallholder">smallholder</option>
              <option value="commercial">commercial</option>
              <option value="agri_youth">agri_youth</option>
            </select>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, emptyRow()])}
          className="border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
        >
          Add row
        </button>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={consentAck}
            onChange={(e) => setConsentAck(e.target.checked)}
          />
          All learners consented
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="bg-emerald-800 px-3 py-1.5 text-sm text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          Submit batch
        </button>
      </div>

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {result ? (
        <div className="mt-4 border border-stone-200 bg-white p-3 text-sm">
          <p>
            {result.succeeded}/{result.total} succeeded, {result.failed} failed
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {result.results.map((r) =>
              r.ok ? (
                <li key={r.index} className="text-emerald-800">
                  #{r.index}: {r.result.fullName} ({r.result.msisdn})
                </li>
              ) : (
                <li key={r.index} className="text-red-700">
                  #{r.index}: {r.error}
                </li>
              )
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
