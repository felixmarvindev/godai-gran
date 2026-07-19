"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type QuizOption = { label: string; text: string; isCorrect: boolean };

type QuestionRow = {
  id: string;
  quizId: string;
  weekNumber: number;
  courseId: string;
  position: number;
  prompt: string;
  options: QuizOption[];
  updatedAt: string;
};

type BlockedRow = {
  userId: string;
  quizId: string;
  courseId: string;
  weekNumber: number;
  attemptCount: number;
  msisdn: string | null;
  fullName: string | null;
  message: string;
};

export default function QuizzesPage() {
  const [weekNumber, setWeekNumber] = useState("");
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [blocked, setBlocked] = useState<BlockedRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [optionsJson, setOptionsJson] = useState("[]");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = questions.find((q) => q.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const qs = weekNumber.trim() ? `?weekNumber=${encodeURIComponent(weekNumber.trim())}` : "";
      const [qRes, bRes] = await Promise.all([
        apiFetch<{ questions: QuestionRow[] }>(`/v1/admin/quizzes/questions${qs}`),
        apiFetch<{ blocked: BlockedRow[] }>(`/v1/admin/quizzes/blocked${qs}`),
      ]);
      setQuestions(qRes.questions);
      setBlocked(bRes.blocked);
    } catch (e) {
      setQuestions([]);
      setBlocked([]);
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }, [weekNumber]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selected) {
      setPrompt("");
      setOptionsJson("[]");
      return;
    }
    setPrompt(selected.prompt);
    setOptionsJson(JSON.stringify(selected.options, null, 2));
  }, [selected]);

  async function saveQuestion() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const options = JSON.parse(optionsJson) as QuizOption[];
      const res = await apiFetch<{
        review?: { edited: boolean; fieldsChanged: string[] };
      }>(`/v1/admin/quizzes/questions/${selectedId}`, {
        method: "PATCH",
        body: JSON.stringify({ prompt, options }),
      });
      const reviewNote = res.review?.edited
        ? ` Edited fields: ${res.review.fieldsChanged.join(", ") || "none"}.`
        : " No content change vs prior version.";
      setMessage(`Question saved.${reviewNote}`);
      await load();
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? "Options must be valid JSON"
          : e instanceof ApiError
            ? e.message
            : e instanceof Error
              ? e.message
              : "Save failed"
      );
    } finally {
      setBusy(false);
    }
  }

  async function generateMcqs() {
    const week = weekNumber.trim();
    if (!week) {
      setError("Set a week number before generating MCQs.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{
        questions: QuestionRow[];
        generation: { provider: string; model: string };
      }>(`/v1/admin/quizzes/weeks/${encodeURIComponent(week)}/generate`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      const rate = await apiFetch<{
        generated: number;
        reviewed: number;
        edited: number;
        editRate: number | null;
      }>(`/v1/admin/quizzes/weeks/${encodeURIComponent(week)}/edit-rate`);
      const rateLabel =
        rate.editRate === null
          ? "no reviews yet"
          : `${Math.round(rate.editRate * 100)}% edited (${rate.edited}/${rate.reviewed})`;
      setMessage(
        `Generated ${res.questions.length} MCQs via ${res.generation.provider}/${res.generation.model}. Edit rate: ${rateLabel}. Review and Save.`
      );
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Generate failed"
      );
    } finally {
      setBusy(false);
    }
  }

  async function notifyBlocked(row: BlockedRow) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{ notified: number }>(`/v1/admin/quizzes/blocked/notify`, {
        method: "POST",
        body: JSON.stringify({ userId: row.userId, weekNumber: row.weekNumber }),
      });
      setMessage(`Notified ${res.notified} learner(s).`);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Notify failed"
      );
    } finally {
      setBusy(false);
    }
  }

  async function unlockBlocked(row: BlockedRow) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/v1/admin/quizzes/blocked/unlock`, {
        method: "POST",
        body: JSON.stringify({
          userId: row.userId,
          quizId: row.quizId,
          notify: true,
        }),
      });
      setMessage(`Unlocked supervised retest for ${row.fullName ?? row.userId}.`);
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Unlock failed"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Quizzes</h1>
        <p className="mt-1 text-sm text-stone-600">
          Generate MCQ candidates from lesson bodies, edit/accept via Save, and review blocked
          learners.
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
        <button
          type="button"
          onClick={() => void load()}
          className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
          disabled={busy}
        >
          Refresh
        </button>
        <button
          type="button"
          onClick={() => void generateMcqs()}
          className="rounded border border-amber-700 bg-amber-50 px-3 py-1.5 text-sm text-amber-950 disabled:opacity-50"
          disabled={busy || !weekNumber.trim()}
          title="Set a week number first"
        >
          Generate MCQs
        </button>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}

      <section className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="overflow-x-auto rounded border border-stone-200">
          <div className="border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold uppercase text-stone-500">
            Questions ({questions.length})
          </div>
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2">Week</th>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Prompt</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr
                  key={q.id}
                  className={`cursor-pointer border-b border-stone-100 hover:bg-stone-50 ${
                    selectedId === q.id ? "bg-amber-50" : ""
                  }`}
                  onClick={() => setSelectedId(q.id)}
                >
                  <td className="px-3 py-2">{q.weekNumber}</td>
                  <td className="px-3 py-2">{q.position}</td>
                  <td className="max-w-md truncate px-3 py-2">{q.prompt}</td>
                </tr>
              ))}
              {questions.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-stone-500">
                    No questions.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <aside className="rounded border border-stone-200 p-4">
          {!selected ? (
            <p className="text-sm text-stone-500">Select a question to edit prompt/options.</p>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-stone-500">
                Week {selected.weekNumber} · Q{selected.position}
              </div>
              <label className="block text-xs text-stone-600">
                Prompt
                <textarea
                  className="mt-1 h-20 w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </label>
              <label className="block text-xs text-stone-600">
                Options JSON (exactly one isCorrect: true)
                <textarea
                  className="mt-1 h-48 w-full rounded border border-stone-300 px-2 py-1.5 font-mono text-xs"
                  value={optionsJson}
                  onChange={(e) => setOptionsJson(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="rounded bg-emerald-800 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                disabled={busy}
                onClick={() => void saveQuestion()}
              >
                Save question
              </button>
            </div>
          )}
        </aside>
      </section>

      <section className="overflow-x-auto rounded border border-stone-200">
        <div className="border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold uppercase text-stone-500">
          Blocked learners ({blocked.length})
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-3 py-2">Week</th>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">MSISDN</th>
              <th className="px-3 py-2">Attempts</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {blocked.map((b) => (
              <tr key={`${b.userId}-${b.weekNumber}`} className="border-b border-stone-100">
                <td className="px-3 py-2">{b.weekNumber}</td>
                <td className="px-3 py-2">{b.fullName ?? "—"}</td>
                <td className="px-3 py-2 font-mono text-xs">{b.msisdn ?? "—"}</td>
                <td className="px-3 py-2">{b.attemptCount}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded border border-stone-300 px-2 py-1 text-xs disabled:opacity-40"
                      disabled={busy}
                      onClick={() => void notifyBlocked(b)}
                      title={b.message}
                    >
                      Notify
                    </button>
                    <button
                      type="button"
                      className="rounded border border-amber-600 bg-amber-50 px-2 py-1 text-xs text-amber-950 disabled:opacity-40"
                      disabled={busy}
                      onClick={() => void unlockBlocked(b)}
                      title="Unlock one supervised retest (S9-05)"
                    >
                      Unlock retest
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {blocked.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-stone-500">
                  No blocked learners.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
