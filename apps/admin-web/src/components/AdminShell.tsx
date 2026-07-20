"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, getAccessToken, readConsoleRole } from "@/lib/session";
import { useEffect, useMemo, useState } from "react";

const ADMIN_NAV = [
  { href: "/", label: "Overview" },
  { href: "/assignments", label: "Assignments" },
  { href: "/lessons", label: "Lessons" },
  { href: "/quizzes", label: "Quizzes" },
  { href: "/learners", label: "Learners" },
  { href: "/register", label: "Assisted reg" },
  { href: "/risk", label: "Risk triage" },
  { href: "/cohort", label: "Cohorts" },
  { href: "/economics", label: "Economics" },
  { href: "/certificates", label: "Certificates" },
  { href: "/verifications", label: "Verifications" },
  { href: "/outbox", label: "Outbox" },
] as const;

const AGENT_NAV = [
  { href: "/", label: "Overview" },
  { href: "/register", label: "Register" },
  { href: "/learners", label: "My learners" },
  { href: "/risk", label: "Risk triage" },
] as const;

function isPublicPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/verify/");
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [role, setRole] = useState<"admin" | "field_agent" | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    setAuthed(Boolean(token));
    setRole(readConsoleRole(token));
    if (!token && !isPublicPath(pathname)) {
      router.replace("/login");
    }
  }, [pathname, router]);

  const nav = useMemo(() => (role === "field_agent" ? AGENT_NAV : ADMIN_NAV), [role]);

  if (isPublicPath(pathname)) {
    return <>{children}</>;
  }

  if (authed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-stone-500">
        Loading…
      </div>
    );
  }

  if (!authed) {
    return null;
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-baseline gap-3">
            <Link href="/" className="text-lg font-semibold tracking-tight text-emerald-800">
              {role === "field_agent" ? "GRAN Agent" : "GRAN Admin"}
            </Link>
            <span className="hidden text-xs text-stone-400 sm:inline">
              {role === "field_agent" ? "Cohort console · S10-04" : "Phase 2 · S0-28"}
            </span>
          </div>
          <button
            type="button"
            className="text-sm text-stone-600 underline-offset-2 hover:underline"
            onClick={() => {
              clearSession();
              router.push("/login");
            }}
          >
            Sign out
          </button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
          {nav.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-sm ${
                  active ? "bg-emerald-800 text-white" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
