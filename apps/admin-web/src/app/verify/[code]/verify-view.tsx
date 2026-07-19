"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type VerifyResponse = {
  valid: boolean;
  holderName: string;
  courseTitle: string;
  issuedAt: string;
  certificateCode: string;
  disclaimer: string;
  signatureValid: boolean | null;
};

export function CertificateVerifyView() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = decodeURIComponent(params.code ?? "");
  const sig = searchParams.get("sig");
  const issued = searchParams.get("issued");

  const [data, setData] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!code) {
      setError("Certificate code required");
      setLoading(false);
      return;
    }

    let cancelled = false;
    const qs = new URLSearchParams();
    if (sig) qs.set("sig", sig);
    if (issued) qs.set("issued", issued);
    qs.set("source", sig ? "qr" : "page");
    const query = qs.toString();

    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<VerifyResponse>(
          `/v1/certificates/verify/${encodeURIComponent(code)}${query ? `?${query}` : ""}`
        );
        if (!cancelled) setData(res);
      } catch (e) {
        if (!cancelled) {
          setData(null);
          setError(
            e instanceof ApiError && e.status === 404
              ? "Certificate not found"
              : e instanceof Error
                ? e.message
                : "Verification failed"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, sig, issued]);

  const issuedLabel = data
    ? new Date(data.issuedAt).toLocaleDateString("en-KE", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      })
    : "";

  return (
    <div className="min-h-screen bg-stone-100 px-4 py-12 text-stone-900">
      <div className="mx-auto max-w-lg">
        <p className="text-sm font-semibold tracking-wide text-emerald-800">GRAN</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Certificate verification</h1>
        <p className="mt-2 text-sm text-stone-600">
          Confirm a platform-issued training certificate by code.
        </p>

        {loading && <p className="mt-8 text-sm text-stone-500">Checking…</p>}

        {!loading && error && (
          <div className="mt-8 border border-red-200 bg-white px-4 py-5">
            <p className="text-sm font-medium text-red-800">Not valid</p>
            <p className="mt-1 text-sm text-stone-600">{error}</p>
            {code ? <p className="mt-3 font-mono text-xs text-stone-500">Code: {code}</p> : null}
          </div>
        )}

        {!loading && data && (
          <div className="mt-8 border border-stone-200 bg-white px-4 py-5">
            <p className="text-sm font-medium text-emerald-800">Valid certificate</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-stone-500">Holder</dt>
                <dd className="font-medium">{data.holderName}</dd>
              </div>
              <div>
                <dt className="text-stone-500">Course</dt>
                <dd className="font-medium">{data.courseTitle}</dd>
              </div>
              <div>
                <dt className="text-stone-500">Issued</dt>
                <dd className="font-medium">{issuedLabel}</dd>
              </div>
              <div>
                <dt className="text-stone-500">Code</dt>
                <dd className="font-mono text-xs">{data.certificateCode}</dd>
              </div>
              <div>
                <dt className="text-stone-500">QR signature</dt>
                <dd className="font-medium">
                  {data.signatureValid === true
                    ? "Authentic"
                    : data.signatureValid === false
                      ? "Tampered or invalid"
                      : "Not checked (open link without signature)"}
                </dd>
              </div>
            </dl>
            <p className="mt-6 border-t border-stone-100 pt-4 text-xs leading-relaxed text-stone-500">
              {data.disclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
