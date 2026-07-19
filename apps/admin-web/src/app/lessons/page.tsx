"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type LessonRow = {
  id: string;
  courseId: string;
  weekNumber: number;
  lessonNumber: number;
  dayOfWeek: number;
  title: string;
  bodyText: string;
  status: string;
  version: number;
  wordCount: number;
  publishedAt: string | null;
  updatedAt: string;
};

export default function LessonsPage() {
  const [weekNumber, setWeekNumber] = useState("");
  const [status, setStatus] = useState("");
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = lessons.find((l) => l.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (weekNumber.trim()) params.set("weekNumber", weekNumber.trim());
      if (status) params.set("status", status);
      const qs = params.toString() ? `?${params}` : "";
      const data = await apiFetch<{ lessons: LessonRow[] }>(`/v1/admin/lessons${qs}`);
      setLessons(data.lessons);
    } catch (e) {
      setLessons([]);
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }, [weekNumber, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selected) {
      setTitle("");
      setBodyText("");
      return;
    }
    setTitle(selected.title);
    setBodyText(selected.bodyText);
  }, [selected]);

  async function save() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/v1/admin/lessons/${selectedId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, bodyText }),
      });
      setMessage("Saved (published lessons return to draft when body changes).");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{
        lesson: { wordCount: number; status: string; ussdScreenCount: number };
      }>(`/v1/admin/lessons/${selectedId}/publish`, {
        method: "POST",
        body: JSON.stringify({ allowShort: false }),
      });
      setMessage(
        `Published (${res.lesson.wordCount} words, ${res.lesson.ussdScreenCount} USSD screens).`
      );
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Publish failed"
      );
    } finally {
      setBusy(false);
    }
  }

  async function expandWithAi() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{
        lesson: { bodyText: string; wordCount: number; status: string };
        expansion: { provider: string; model: string; wordCount: number };
      }>(`/v1/admin/lessons/${selectedId}/expand`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setBodyText(res.lesson.bodyText);
      setMessage(
        `Draft expanded (${res.expansion.wordCount} words via ${res.expansion.provider}/${res.expansion.model}). Review, then Save if needed and Publish.`
      );
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Expand failed"
      );
    } finally {
      setBusy(false);
    }
  }

  const liveWordCount = bodyText.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Lessons</h1>
        <p className="mt-1 text-sm text-stone-600">
          Expand stubs with AI (or offline studio draft), edit, then publish (160–300 words
          required).
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          Week
          <input
            className="w-20 rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={weekNumber}
            onChange={(e) => setWeekNumber(e.target.value)}
            placeholder="all"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-stone-600">
          Status
          <select
            className="rounded border border-stone-300 px-2 py-1.5 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Any</option>
            <option value="draft">draft</option>
            <option value="published">published</option>
            <option value="archived">archived</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
          disabled={busy}
        >
          Refresh
        </button>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="overflow-x-auto rounded border border-stone-200">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2">W</th>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Words</th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((l) => (
                <tr
                  key={l.id}
                  className={`cursor-pointer border-b border-stone-100 hover:bg-stone-50 ${
                    selectedId === l.id ? "bg-amber-50" : ""
                  }`}
                  onClick={() => setSelectedId(l.id)}
                >
                  <td className="px-3 py-2">{l.weekNumber}</td>
                  <td className="px-3 py-2">{l.lessonNumber}</td>
                  <td className="px-3 py-2 font-medium">{l.title}</td>
                  <td className="px-3 py-2">{l.status}</td>
                  <td className="px-3 py-2">{l.wordCount}</td>
                </tr>
              ))}
              {lessons.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-stone-500">
                    No lessons.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <aside className="rounded border border-stone-200 p-4">
          {!selected ? (
            <p className="text-sm text-stone-500">Select a lesson to edit and publish.</p>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-stone-500">
                Week {selected.weekNumber} · Lesson {selected.lessonNumber} · v{selected.version} ·{" "}
                {selected.status}
              </div>
              <label className="block text-xs text-stone-600">
                Title
                <input
                  className="mt-1 w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="block text-xs text-stone-600">
                Body ({liveWordCount} words — need 160–300 to publish)
                <textarea
                  className="mt-1 h-64 w-full rounded border border-stone-300 px-2 py-1.5 font-mono text-xs"
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded border border-amber-700 bg-amber-50 px-3 py-1.5 text-sm text-amber-950 disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void expandWithAi()}
                >
                  Expand with AI
                </button>
                <button
                  type="button"
                  className="rounded border border-stone-300 px-3 py-1.5 text-sm disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void save()}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="rounded bg-emerald-800 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void publish()}
                >
                  Publish
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
