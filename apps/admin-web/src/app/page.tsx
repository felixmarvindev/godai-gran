import Link from "next/link";

const MODULES = [
  {
    href: "/assignments",
    title: "Assignments",
    blurb: "DONE + media proof review — approve/flag against GET/PATCH /v1/admin/assignments",
    ready: true,
  },
  {
    href: "/lessons",
    title: "Lessons",
    blurb: "Dispatch + content patch/publish",
    ready: false,
  },
  {
    href: "/quizzes",
    title: "Quizzes",
    blurb: "Blocked weeks + question patch",
    ready: false,
  },
  {
    href: "/learners",
    title: "Learners",
    blurb: "Search users / progress (API TBD)",
    ready: false,
  },
  {
    href: "/certificates",
    title: "Certificates",
    blurb: "Issue / verify links",
    ready: false,
  },
  {
    href: "/outbox",
    title: "Outbox",
    blurb: "Notification failures (API TBD)",
    ready: false,
  },
] as const;

export default function OverviewPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Overview</h1>
      <p className="mt-1 max-w-2xl text-sm text-stone-600">
        Operations console for GRAN. Start the API on :3000, then use modules below. Assignments is
        wired first; other screens land as APIs expand.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {MODULES.map((m) => (
          <li key={m.href}>
            <Link
              href={m.href}
              className="block border border-stone-200 bg-white p-4 transition hover:border-emerald-700"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-stone-900">{m.title}</span>
                <span className={`text-xs ${m.ready ? "text-emerald-700" : "text-stone-400"}`}>
                  {m.ready ? "Live" : "Stub"}
                </span>
              </div>
              <p className="mt-1 text-sm text-stone-500">{m.blurb}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
