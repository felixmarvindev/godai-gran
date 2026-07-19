"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type UnitEconomicsResponse = {
  window: { from: string | null; to: string | null };
  ratesKes: { whatsapp: number; sms: number; ussdSession: number };
  counts: {
    messagesByChannel: { whatsapp: number; sms: number; ussd: number };
    smsFallbackCount: number;
    smsPrimaryCount: number;
    reminderLessonCount: number;
    reminderQuizCount: number;
    reminderReengagementCount: number;
    ussdSessions: number;
    activeLearners: number;
    certifiedFarmers: number;
  };
  metrics: {
    messagesTotal: number;
    messagesPerActiveLearner: number | null;
    smsFallbackShare: number | null;
    reminderVolume: number;
    estimatedCostKes: number | null;
    costPerActiveLearnerKes: number | null;
    costPerCertifiedFarmerKes: number | null;
  };
};

function fmt(n: number | null | undefined, digits = 2): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("en-KE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function pct(n: number | null | undefined): string {
  if (n == null) return "—";
  return `${(n * 100).toFixed(1)}%`;
}

export default function EconomicsPage() {
  const [data, setData] = useState<UnitEconomicsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<UnitEconomicsResponse>("/v1/admin/unit-economics");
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
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Unit economics</h1>
          <p className="mt-1 text-sm text-stone-600">
            Messaging volume and estimated KES cost per active / certified learner (EA-021).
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

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Msgs / active learner" value={fmt(data.metrics.messagesPerActiveLearner)} />
            <Kpi label="SMS fallback share" value={pct(data.metrics.smsFallbackShare)} />
            <Kpi label="Cost / active (KES)" value={fmt(data.metrics.costPerActiveLearnerKes)} />
            <Kpi
              label="Cost / certified (KES)"
              value={fmt(data.metrics.costPerCertifiedFarmerKes)}
            />
          </div>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded border border-stone-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-stone-800">Messages (sent)</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row label="WhatsApp" value={String(data.counts.messagesByChannel.whatsapp)} />
                <Row label="SMS (all)" value={String(data.counts.messagesByChannel.sms)} />
                <Row label="SMS primary" value={String(data.counts.smsPrimaryCount)} />
                <Row label="SMS fallback" value={String(data.counts.smsFallbackCount)} />
                <Row label="Total messages" value={String(data.metrics.messagesTotal)} />
              </dl>
            </div>
            <div className="rounded border border-stone-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-stone-800">Sessions & reminders</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row label="USSD sessions" value={String(data.counts.ussdSessions)} />
                <Row label="Lesson reminders" value={String(data.counts.reminderLessonCount)} />
                <Row label="Quiz reminders" value={String(data.counts.reminderQuizCount)} />
                <Row label="Re-engagement" value={String(data.counts.reminderReengagementCount)} />
                <Row label="Reminder volume" value={String(data.metrics.reminderVolume)} />
              </dl>
            </div>
            <div className="rounded border border-stone-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-stone-800">Denominators</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row label="Active enrolments" value={String(data.counts.activeLearners)} />
                <Row label="Certificates issued" value={String(data.counts.certifiedFarmers)} />
                <Row
                  label="Estimated total cost (KES)"
                  value={fmt(data.metrics.estimatedCostKes)}
                />
              </dl>
            </div>
            <div className="rounded border border-stone-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-stone-800">Rates in use (KES)</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row label="WhatsApp / msg" value={fmt(data.ratesKes.whatsapp, 2)} />
                <Row label="SMS / msg" value={fmt(data.ratesKes.sms, 2)} />
                <Row label="USSD / session" value={fmt(data.ratesKes.ussdSession, 2)} />
              </dl>
              <p className="mt-3 text-xs text-stone-500">
                Override via COST_WA_KES, COST_SMS_KES, COST_USSD_SESSION_KES. See
                wiki/commercial/messaging-cost-model.md.
              </p>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-stone-200 bg-white px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums text-stone-900">{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 pb-1">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-medium tabular-nums text-stone-900">{value}</dd>
    </div>
  );
}
