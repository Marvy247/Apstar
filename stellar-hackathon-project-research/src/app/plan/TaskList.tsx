"use client";

import { useMemo, useState, useTransition } from "react";
import type { Task } from "@/db/schema";

const trackTone: Record<string, string> = {
  contracts: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  backend: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  frontend: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  docs: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  demo: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  ops: "bg-slate-700/40 text-slate-300 border-slate-600/40",
};

const prioTone: Record<string, string> = {
  P0: "text-rose-300",
  P1: "text-amber-300",
  P2: "text-emerald-300",
};

export function TaskList({ initialTasks }: { initialTasks: Task[] }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const days = useMemo(() => Array.from(new Set(tasks.map((t) => t.day))), [tasks]);
  const totalHours = tasks.reduce((a, t) => a + t.hours, 0);
  const doneHours = tasks.filter((t) => t.done).reduce((a, t) => a + t.hours, 0);
  const pct = totalHours ? Math.round((doneHours / totalHours) * 100) : 0;

  function toggle(task: Task) {
    const next = !task.done;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, done: next } : t)));
    startTransition(async () => {
      try {
        const res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ done: next }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setError(null);
      } catch (e) {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, done: !next } : t)));
        setError(`Could not save task state (${e instanceof Error ? e.message : "unknown error"}).`);
      }
    });
  }

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-slate-300">
            Progress: <strong className="text-white">{doneHours}h</strong> of {totalHours}h scheduled · {tasks.filter((t) => t.done).length}/{tasks.length} tasks
          </span>
          <span className="text-slate-400">{isPending ? "Saving…" : `${pct}% complete`}</span>
        </div>
        <div className="mt-2 h-3 w-full rounded bg-slate-800">
          <div className="h-3 rounded bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}
      </div>

      {days.map((day) => {
        const dayTasks = tasks.filter((t) => t.day === day);
        const h = dayTasks.reduce((a, t) => a + t.hours, 0);
        return (
          <section key={day}>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-lg font-semibold text-white">{day}</h2>
              <span className="text-xs text-slate-400">{h}h planned</span>
            </div>
            <ul className="space-y-2">
              {dayTasks.map((t) => (
                <li
                  key={t.id}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition ${
                    t.done ? "border-emerald-500/30 bg-emerald-500/5" : "border-slate-800 bg-slate-900/60"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() => toggle(t)}
                    className="mt-1 h-4 w-4 accent-amber-400"
                    aria-label={`Mark ${t.title} as ${t.done ? "not done" : "done"}`}
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-medium ${t.done ? "text-slate-400 line-through" : "text-white"}`}>{t.title}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${trackTone[t.track] ?? trackTone.ops}`}>{t.track}</span>
                      <span className={`text-xs font-semibold ${prioTone[t.priority] ?? ""}`}>{t.priority}</span>
                      <span className="text-xs text-slate-500">{t.hours}h</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{t.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
