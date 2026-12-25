"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { apiFetch, apiJson } from "@/lib/api"
import type { Roadmap, Task } from "@/lib/types"
import { countByDay, currentDayTasks, currentStreak, longestStreak } from "@/lib/activity"
import { ActivityHeatmap } from "@/components/activity-heatmap"
import { PageHeader, PageShell, ProgressBar } from "@/components/page-shell"

function StatCard({ label, value, hint, i }: { label: string; value: string; hint?: string; i: number }) {
  return (
    <div className="glass-card lift fade-up p-5" style={{ ["--i" as string]: i }}>
      <p className="text-xs uppercase tracking-wide text-zinc-400">{label}</p>
      <p className="text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">{value}</p>
      {hint && <p className="text-xs text-zinc-400 mt-1">{hint}</p>}
    </div>
  )
}

export default function DashboardPage() {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const roadmapData = await apiJson<Roadmap[]>("/roadmaps")
        setRoadmaps(roadmapData)
        // Every roadmap's tasks in parallel
        const results = await Promise.all(
          roadmapData.map((rm) => apiJson<{ tasks: Task[] }>(`/roadmap/${rm.roadmap_id}`))
        )
        setTasks(results.flatMap((r) => (Array.isArray(r.tasks) ? r.tasks : [])))
      } catch (err) {
        console.error("Failed to load dashboard", err)
        setError("Could not load your dashboard. Please refresh the page.")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const counts = useMemo(() => countByDay(tasks), [tasks])
  const streak = useMemo(() => currentStreak(counts), [counts])
  const best = useMemo(() => longestStreak(counts), [counts])
  const completed = tasks.filter((t) => t.completed).length
  const focus = useMemo(() => currentDayTasks(tasks), [tasks])
  const titleOf = (id: number) => roadmaps.find((r) => r.roadmap_id === id)?.description ?? ""

  const progressOf = (roadmapId: number) => {
    const list = tasks.filter((t) => t.roadmap_id === roadmapId)
    return list.length ? Math.round((list.filter((t) => t.completed).length / list.length) * 100) : 0
  }

  // Optimistic: update immediately. If the API refuses, revert only this task,
  // so other ticks saved in the meantime are kept.
  const toggleTask = async (task: Task) => {
    const completedNow = !task.completed
    const setOne = (fields: Partial<Task>) =>
      setTasks((curr) => curr.map((t) => (t.id === task.id ? { ...t, ...fields } : t)))
    setOne({ completed: completedNow, completed_at: completedNow ? new Date().toISOString() : null })
    try {
      const res = await apiFetch("/task/update", {
        method: "POST",
        body: JSON.stringify({ task_id: task.id, completed: completedNow }),
      })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      setOne({ completed: task.completed, completed_at: task.completed_at })
    }
  }

  const deleteRoadmap = async (roadmapId: number) => {
    if (!confirm("Delete this roadmap permanently? Its tasks and materials are deleted too.")) return
    const res = await apiFetch(`/roadmap/${roadmapId}`, { method: "DELETE" })
    if (!res.ok) {
      alert("Could not delete the roadmap. Please try again.")
      return
    }
    setRoadmaps((prev) => prev.filter((r) => r.roadmap_id !== roadmapId))
    setTasks((prev) => prev.filter((t) => t.roadmap_id !== roadmapId))
  }

  return (
    <PageShell>
      <PageHeader
        title="Dashboard"
        subtitle="Track your momentum and stay consistent"
        action={
          <Link href="/generate" className="btn-primary w-full sm:w-auto">
            + New roadmap
          </Link>
        }
      />

      {error && <div className="glass-card p-4 mb-6 text-red-400 fade-up">{error}</div>}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        {loading ? (
          [0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[104px]" />)
        ) : (
          <>
            <StatCard i={0} label="Active roadmaps" value={String(roadmaps.length)} />
            <StatCard i={1} label="Tasks completed" value={String(completed)} hint={`of ${tasks.length} planned`} />
            <StatCard i={2} label="Current streak" value={`🔥 ${streak}`} hint={streak === 1 ? "day" : "days"} />
            <StatCard i={3} label="Longest streak" value={String(best)} hint={best === 1 ? "day" : "days"} />
          </>
        )}
      </div>

      {/* Heatmap */}
      <section className="glass-card fade-up p-5 sm:p-6 mb-8" style={{ ["--i" as string]: 4 }}>
        {loading ? <div className="skeleton h-[150px]" /> : <ActivityHeatmap counts={counts} />}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Roadmaps */}
        <section className="lg:col-span-2">
          <h2 className="text-xl font-bold text-white mb-4">Your roadmaps</h2>

          {loading ? (
            <div className="space-y-4">
              {[0, 1].map((i) => <div key={i} className="skeleton h-32" />)}
            </div>
          ) : roadmaps.length === 0 ? (
            <div className="glass-card p-8 text-center fade-up">
              <p className="text-4xl mb-3">🧭</p>
              <p className="text-zinc-300 font-medium">No roadmaps yet</p>
              <p className="text-zinc-400 text-sm mt-1 mb-5">Tell Momentum what you want to learn and get a day-by-day plan.</p>
              <Link href="/generate" className="btn-primary">Create your first roadmap</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {roadmaps.map((r, i) => {
                const progress = progressOf(r.roadmap_id)
                return (
                  <div
                    key={r.roadmap_id}
                    className="glass-card lift fade-up group relative flex flex-col p-5"
                    style={{ ["--i" as string]: i + 5 }}
                  >
                    <Link href={`/roadmap/${r.roadmap_id}/weeks`} className="flex-1">
                      <h3 className="text-base font-semibold text-white group-hover:text-blue-400 transition-colors pr-14 line-clamp-2">
                        {r.description}
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1 capitalize">
                        {r.duration_weeks} weeks · {r.level}
                      </p>
                      <div className="mt-4">
                        <ProgressBar value={progress} />
                        <p className="text-xs text-zinc-400 mt-2">{progress}% completed</p>
                      </div>
                    </Link>
                    <div className="flex items-center gap-4 mt-4 pt-3 border-t border-zinc-800/60 text-xs">
                      <Link href={`/roadmap/${r.roadmap_id}/materials`} className="text-zinc-400 hover:text-blue-400 transition-colors">
                        📚 Materials
                      </Link>
                      <button
                        onClick={() => deleteRoadmap(r.roadmap_id)}
                        className="ml-auto text-zinc-400 hover:text-red-400 transition-colors sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Today's focus */}
        <aside>
          <h2 className="text-xl font-bold text-white mb-4">Today’s focus</h2>
          <div className="glass-card fade-up p-5 space-y-1" style={{ ["--i" as string]: 6 }}>
            {loading ? (
              [0, 1, 2].map((i) => <div key={i} className="skeleton h-10 mb-2" />)
            ) : focus.length === 0 ? (
              <p className="text-sm text-zinc-400 py-2">
                {roadmaps.length ? "All caught up 🎉" : "Create a roadmap to see today’s tasks here."}
              </p>
            ) : (
              focus.map((t) => (
                <label
                  key={t.id}
                  className="flex gap-3 items-start rounded-lg p-2 -mx-2 hover:bg-zinc-800/50 transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={t.completed}
                    onChange={() => toggleTask(t)}
                    className="accent-blue-500 mt-1 w-4 h-4 shrink-0"
                  />
                  <span className="min-w-0">
                    <span className={`block text-sm transition-colors ${t.completed ? "line-through text-zinc-400" : "text-zinc-200"}`}>
                      {t.task_text}
                    </span>
                    <span className="block text-xs text-zinc-400 truncate">
                      W{t.week_number} · D{t.day_number} · {titleOf(t.roadmap_id)}
                    </span>
                  </span>
                </label>
              ))
            )}
          </div>
        </aside>
      </div>
    </PageShell>
  )
}
