"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { apiJson, ApiError } from "@/lib/api"
import type { Roadmap, WeekSummary } from "@/lib/types"
import { PageHeader, PageShell, ProgressBar } from "@/components/page-shell"

export default function RoadmapWeeksPage() {
  const { id: roadmapId } = useParams<{ id: string }>()
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null)
  const [weeks, setWeeks] = useState<WeekSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const [weekData, roadmaps] = await Promise.all([
          apiJson<WeekSummary[]>(`/roadmap/${roadmapId}/weeks`),
          apiJson<Roadmap[]>("/roadmaps"),
        ])
        setWeeks(Array.isArray(weekData) ? weekData : [])
        setRoadmap(roadmaps.find((r) => String(r.roadmap_id) === roadmapId) ?? null)
      } catch (err) {
        setError(err instanceof ApiError && err.status === 404 ? "This roadmap doesn't exist." : "Could not load this roadmap.")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [roadmapId])

  const total = weeks.reduce((s, w) => s + w.total_tasks, 0)
  const done = weeks.reduce((s, w) => s + w.completed_tasks, 0)
  const overall = total ? Math.round((done / total) * 100) : 0
  const current = weeks.find((w) => w.progress < 100)?.week_number

  return (
    <PageShell width="max-w-5xl">
      <Link href="/dashboard" className="fade-up inline-block text-sm text-zinc-400 hover:text-zinc-300 transition-colors mb-4">
        ← Dashboard
      </Link>

      <PageHeader
        title={roadmap?.description ?? "Roadmap progress"}
        subtitle={
          roadmap ? (
            <>
              {roadmap.duration_weeks} week{roadmap.duration_weeks === 1 ? "" : "s"} ·{" "}
              <span className="capitalize">{roadmap.level}</span> · {roadmap.daily_hours} h/day
            </>
          ) : (
            "Track your weekly momentum"
          )
        }
        action={
          <Link href={`/roadmap/${roadmapId}/materials`} className="btn-ghost w-full sm:w-auto">
            📚 Learning materials
          </Link>
        }
      />

      {error ? (
        <div className="glass-card p-6 text-red-400 fade-up">{error}</div>
      ) : (
        <>
          <div className="glass-card fade-up p-5 mb-8" style={{ ["--i" as string]: 1 }}>
            {loading ? (
              <div className="skeleton h-12" />
            ) : (
              <>
                <div className="flex items-baseline justify-between mb-3">
                  <span className="text-sm text-zinc-400">Overall progress</span>
                  <span className="text-2xl font-bold text-white tabular-nums">{overall}%</span>
                </div>
                <ProgressBar value={overall} className="h-3" />
                <p className="text-xs text-zinc-400 mt-2">{done} of {total} tasks completed</p>
              </>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-36" />)}
            </div>
          ) : weeks.length === 0 ? (
            <p className="text-zinc-400">No weeks found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {weeks.map((w, i) => {
                const isCurrent = w.week_number === current
                const isDone = w.progress === 100
                return (
                  <Link
                    key={w.week_number}
                    href={`/roadmap/${roadmapId}/week/${w.week_number}`}
                    className={`glass-card lift fade-up block p-5 ${isCurrent ? "!border-blue-500/60 ring-1 ring-blue-500/30" : ""}`}
                    style={{ ["--i" as string]: i + 2 }}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <h2 className="text-lg font-semibold text-zinc-50">Week {w.week_number}</h2>
                      {isDone ? (
                        <span className="text-xs px-2 py-0.5 rounded bg-green-600/20 text-green-400 shrink-0">Completed</span>
                      ) : isCurrent ? (
                        <span className="text-xs px-2 py-0.5 rounded bg-blue-600/20 text-blue-300 shrink-0">Continue here</span>
                      ) : null}
                    </div>
                    <p className="text-sm text-zinc-400 line-clamp-2 min-h-[2.5rem]">🎯 {w.weekly_goal}</p>
                    <div className="mt-4">
                      <ProgressBar value={w.progress} />
                      <div className="flex justify-between mt-2 text-xs text-zinc-400">
                        <span>{w.completed_tasks} / {w.total_tasks} tasks</span>
                        <span className="tabular-nums">{w.progress}%</span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </>
      )}
    </PageShell>
  )
}
