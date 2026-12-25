"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { apiFetch, apiJson, ApiError } from "@/lib/api"
import type { Roadmap } from "@/lib/types"
import { PageShell, ProgressBar } from "@/components/page-shell"

type Task = {
  id: string
  task_text: string
  completed: boolean
  category?: string | null
  effort?: string | null
  weekly_goal?: string | null
}

type WeekData = {
  week_number: number
  progress: number
  days: Record<string, Task[]>
}

const EFFORT_STYLE: Record<string, string> = {
  light: "bg-emerald-600/15 text-emerald-300",
  medium: "bg-amber-600/15 text-amber-300",
  deep: "bg-rose-600/15 text-rose-300",
}

function recompute(days: Record<string, Task[]>): number {
  const all = Object.values(days).flat()
  return all.length ? Math.round((all.filter((t) => t.completed).length / all.length) * 100) : 0
}

export default function WeekPage() {
  const { id, week } = useParams<{ id: string; week: string }>()
  const weekNumber = Number(week)

  const [data, setData] = useState<WeekData | null>(null)
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    if (!id || !week) return
    setLoading(true)
    setError(null)
    Promise.all([apiJson<WeekData>(`/roadmap/${id}/week/${week}`), apiJson<Roadmap[]>("/roadmaps")])
      .then(([weekData, roadmaps]) => {
        setData(weekData)
        setRoadmap(roadmaps.find((r) => String(r.roadmap_id) === id) ?? null)
      })
      .catch((err) =>
        setError(err instanceof ApiError && err.status === 404 ? "This roadmap doesn't exist." : "Could not load this week. Please try again.")
      )
      .finally(() => setLoading(false))
  }, [id, week])

  const setCompleted = (taskId: string, completed: boolean) =>
    setData((curr) => {
      if (!curr) return curr
      const days = Object.fromEntries(
        Object.entries(curr.days).map(([d, tasks]) => [d, tasks.map((t) => (t.id === taskId ? { ...t, completed } : t))])
      )
      return { ...curr, days, progress: recompute(days) }
    })

  // Optimistic toggle. On failure only this task is reverted, so other ticks
  // made in the meantime are kept.
  const toggleTask = async (taskId: string, completed: boolean) => {
    setCompleted(taskId, completed)
    setSaveError(false)
    try {
      const res = await apiFetch(`/task/update`, {
        method: "POST",
        body: JSON.stringify({ task_id: taskId, completed }),
      })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      setCompleted(taskId, !completed)
      setSaveError(true)
    }
  }

  const all = data ? Object.values(data.days).flat() : []
  const completedCount = all.filter((t) => t.completed).length
  const weeklyGoal = all.find((t) => t.weekly_goal)?.weekly_goal
  const lastWeek = roadmap?.duration_weeks ?? weekNumber

  return (
    <PageShell width="max-w-4xl">
      <Link href={`/roadmap/${id}/weeks`} className="fade-up inline-block text-sm text-zinc-400 hover:text-zinc-300 transition-colors mb-4">
        ← All weeks
      </Link>

      {error ? (
        <div className="glass-card p-6 text-red-400 fade-up">{error}</div>
      ) : loading || !data ? (
        <div className="space-y-4">
          <div className="skeleton h-24" />
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-32" />)}
        </div>
      ) : (
        <>
          <div className="fade-up mb-6">
            <p className="text-sm text-zinc-400 truncate">{roadmap?.description}</p>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">Week {data.week_number}</h1>
            {weeklyGoal && <p className="text-zinc-400 mt-2">🎯 {weeklyGoal}</p>}
          </div>

          {/* Sticks right under the nav; the backdrop hides tasks scrolling behind it */}
          <div className="sticky top-16 z-10 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-3 pb-3 mb-3 bg-zinc-950/85 backdrop-blur-md">
            <div className="glass-card fade-up p-5" style={{ ["--i" as string]: 1 }}>
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-sm text-zinc-400">{completedCount} / {all.length} tasks completed</span>
                <span className="text-lg font-bold text-white tabular-nums">{data.progress}%</span>
              </div>
              <ProgressBar value={data.progress} />
              {saveError && <p className="text-xs text-red-400 mt-2">Couldn’t save that change. Please try again.</p>}
            </div>
          </div>

          <div className="space-y-4">
            {Object.entries(data.days)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([day, tasks], i) => {
                const dayDone = tasks.every((t) => t.completed)
                return (
                  <section key={day} className="glass-card fade-up p-5" style={{ ["--i" as string]: i + 2 }}>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-white font-semibold">Day {day}</h2>
                      {dayDone && <span className="text-xs px-2 py-0.5 rounded bg-green-600/20 text-green-400 animate-in zoom-in duration-300">Done ✓</span>}
                    </div>
                    <div className="space-y-1">
                      {tasks.map((t) => (
                        <label
                          key={t.id}
                          className="flex gap-3 items-start rounded-lg p-2 -mx-2 hover:bg-zinc-800/50 transition-colors cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={t.completed}
                            onChange={(e) => toggleTask(t.id, e.target.checked)}
                            className="accent-blue-500 mt-1 w-4 h-4 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className={`transition-colors duration-300 ${t.completed ? "line-through text-zinc-400" : "text-zinc-200"}`}>
                              {t.task_text}
                            </p>
                            {(t.category || t.effort) && (
                              <div className="flex gap-2 mt-1.5">
                                {t.category && (
                                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 capitalize">{t.category}</span>
                                )}
                                {t.effort && (
                                  <span className={`text-[11px] px-1.5 py-0.5 rounded capitalize ${EFFORT_STYLE[t.effort] ?? "bg-zinc-800 text-zinc-400"}`}>
                                    {t.effort}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  </section>
                )
              })}
          </div>

          <div className="flex justify-between gap-4 mt-8">
            {weekNumber > 1 ? (
              <Link href={`/roadmap/${id}/week/${weekNumber - 1}`} className="btn-ghost">← Week {weekNumber - 1}</Link>
            ) : <span />}
            {weekNumber < lastWeek && (
              <Link href={`/roadmap/${id}/week/${weekNumber + 1}`} className="btn-ghost">Week {weekNumber + 1} →</Link>
            )}
          </div>
        </>
      )}
    </PageShell>
  )
}
