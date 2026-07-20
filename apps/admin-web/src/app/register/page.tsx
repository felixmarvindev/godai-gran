"use client";

import { useState } from "react";
import Link from "next/link";
import { ApiError, apiFetch } from "@/lib/api";

type AssistedResult = {
  userId: string;
  msisdn: string;
  fullName: string;
  registrationChannel: string;
  enrolmentId: string | null;
  cohortAssigned: boolean;
};

export default function AssistedRegisterPage() {
  const [msisdn, setMsisdn] = useState("+254");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [countyId, setCountyId] = useState("21");
  const [userType, setUserType] = useState("smallholder");
  const [whatsappOptedIn, setWhatsappOptedIn] = useState(true);
  const [consentAck, setConsentAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssistedResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendOtp() {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ expiresIn: number; devOtp?: string }>("/v1/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ msisdn }),
      });
      setDevOtp(res.devOtp ?? null);
      if (res.devOtp) setOtp(res.devOtp);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "OTP failed");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      if (!consentAck) {
        throw new Error("Consent acknowledgement required");
      }
      const res = await apiFetch<AssistedResult>("/v1/console/assisted-register", {
        method: "POST",
        body: JSON.stringify({
          msisdn,
          otp,
          fullName,
          nationalId,
          countyId: Number(countyId),
          userType,
          whatsappOptedIn,
          consentAck: true,
        }),
      });
      setResult(res);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Register failed"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Assisted registration</h1>
      <p className="mt-1 text-sm text-stone-600">
        OTP goes to the learner&apos;s phone. Consent + enrol + cohort assign happen in one step.{" "}
        <Link href="/register/batch" className="text-emerald-800 underline">
          Batch co-op list
        </Link>
      </p>

      <div className="mt-6 max-w-xl space-y-3 border border-stone-200 bg-white p-4">
        <label className="block text-sm">
          Learner MSISDN
          <input
            className="mt-1 w-full border border-stone-300 px-2 py-1.5 font-mono text-sm"
            value={msisdn}
            onChange={(e) => setMsisdn(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendOtp()}
            className="bg-emerald-800 px-3 py-1.5 text-sm text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            Send OTP to learner
          </button>
          {devOtp ? (
            <span className="text-xs text-stone-500 self-center">dev OTP: {devOtp}</span>
          ) : null}
        </div>
        <label className="block text-sm">
          OTP
          <input
            className="mt-1 w-32 border border-stone-300 px-2 py-1.5 font-mono text-sm"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            inputMode="numeric"
          />
        </label>
        <label className="block text-sm">
          Full name
          <input
            className="mt-1 w-full border border-stone-300 px-2 py-1.5 text-sm"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          National ID
          <input
            className="mt-1 w-full border border-stone-300 px-2 py-1.5 font-mono text-sm"
            value={nationalId}
            onChange={(e) => setNationalId(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          County ID
          <input
            className="mt-1 w-24 border border-stone-300 px-2 py-1.5 text-sm"
            value={countyId}
            onChange={(e) => setCountyId(e.target.value)}
            inputMode="numeric"
          />
        </label>
        <label className="block text-sm">
          User type
          <select
            className="mt-1 w-full border border-stone-300 px-2 py-1.5 text-sm"
            value={userType}
            onChange={(e) => setUserType(e.target.value)}
          >
            <option value="smallholder">smallholder</option>
            <option value="commercial">commercial</option>
            <option value="agri_youth">agri_youth</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={whatsappOptedIn}
            onChange={(e) => setWhatsappOptedIn(e.target.checked)}
          />
          WhatsApp opt-in
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={consentAck}
            onChange={(e) => setConsentAck(e.target.checked)}
          />
          Learner consented to GRAN registration (KDPA)
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="bg-emerald-800 px-3 py-1.5 text-sm text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          Register + enrol
        </button>
      </div>

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {result ? (
        <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Registered {result.fullName} ({result.msisdn}). Channel={result.registrationChannel}.
          Enrolment={result.enrolmentId ?? "none"}. Cohort assigned.
        </div>
      ) : null}
    </div>
  );
}
