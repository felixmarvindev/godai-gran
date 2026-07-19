"use client";

import { Suspense } from "react";
import { CertificateVerifyView } from "./verify-view";

export default function CertificateVerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-stone-500">
          Loading…
        </div>
      }
    >
      <CertificateVerifyView />
    </Suspense>
  );
}
