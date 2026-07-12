function StubPage({ title, endpoint }: { title: string; endpoint: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-stone-600">
        Placeholder for Phase 2 admin module. Target API:{" "}
        <code className="text-xs">{endpoint}</code>
      </p>
    </div>
  );
}

export default function LessonsPage() {
  return <StubPage title="Lessons" endpoint="POST /v1/admin/lessons/dispatch · PATCH /publish" />;
}
