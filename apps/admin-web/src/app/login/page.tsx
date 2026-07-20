"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { assertConsoleAccessToken, setAccessToken, setDispatchKey } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [msisdn, setMsisdn] = useState("+254");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [pasteToken, setPasteToken] = useState("");
  const [dispatchKey, setDispatchKeyInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendOtp() {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ ok?: boolean; devOtp?: string }>("/v1/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ msisdn }),
      });
      setDevOtp(res.devOtp ?? null);
      if (res.devOtp) {
        setOtp(res.devOtp);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send OTP");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{
        token: string;
        purpose?: string;
        role?: string;
      }>("/v1/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ msisdn, otp }),
      });
      if (res.purpose !== "access" || (res.role !== "admin" && res.role !== "field_agent")) {
        throw new Error("Console role required. Sign in with an admin or field_agent account.");
      }
      assertConsoleAccessToken(res.token);
      setAccessToken(res.token);
      setDispatchKey(dispatchKey);
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "OTP verify failed");
    } finally {
      setBusy(false);
    }
  }

  function savePastedToken() {
    setError(null);
    if (!pasteToken.trim()) {
      setError("Paste an access JWT");
      return;
    }
    try {
      assertConsoleAccessToken(pasteToken.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid console token");
      return;
    }
    setAccessToken(pasteToken.trim());
    setDispatchKey(dispatchKey);
    router.push("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4">
      <div className="w-full max-w-md border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-emerald-900">GRAN Admin</h1>
        <p className="mt-1 text-sm text-stone-500">
          Sign in with an <span className="font-medium text-stone-700">admin</span> MSISDN (dev OTP)
          or paste an admin access token.
        </p>

        <div className="mt-6 space-y-3">
          <label className="block text-sm font-medium text-stone-700">
            MSISDN
            <input
              className="mt-1 w-full border border-stone-300 px-3 py-2 text-sm"
              value={msisdn}
              onChange={(e) => setMsisdn(e.target.value)}
              autoComplete="tel"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendOtp()}
              className="border border-stone-300 px-3 py-2 text-sm hover:bg-stone-50 disabled:opacity-50"
            >
              Send OTP
            </button>
            {devOtp ? (
              <span className="self-center text-xs text-emerald-700">dev OTP: {devOtp}</span>
            ) : null}
          </div>
          <label className="block text-sm font-medium text-stone-700">
            OTP
            <input
              className="mt-1 w-full border border-stone-300 px-3 py-2 text-sm"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              inputMode="numeric"
            />
          </label>
          <label className="block text-sm font-medium text-stone-700">
            Dispatch key (optional; required in production)
            <input
              className="mt-1 w-full border border-stone-300 px-3 py-2 text-sm"
              value={dispatchKey}
              onChange={(e) => setDispatchKeyInput(e.target.value)}
              type="password"
              autoComplete="off"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void verifyOtp()}
            className="w-full bg-emerald-800 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            Verify &amp; enter
          </button>
        </div>

        <div className="my-6 border-t border-stone-200 pt-6">
          <label className="block text-sm font-medium text-stone-700">
            Or paste access JWT
            <textarea
              className="mt-1 w-full border border-stone-300 px-3 py-2 font-mono text-xs"
              rows={3}
              value={pasteToken}
              onChange={(e) => setPasteToken(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={savePastedToken}
            className="mt-2 w-full border border-stone-300 px-3 py-2 text-sm hover:bg-stone-50"
          >
            Use token
          </button>
        </div>

        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </div>
  );
}
