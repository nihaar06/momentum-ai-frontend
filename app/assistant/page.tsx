"use client"

import type React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { apiJson, ApiError } from "@/lib/api"
import { Navigation } from "@/components/nav"

type Roadmap = {
  roadmap_id: number
  description: string
  duration_weeks: number
}

type Source = {
  n: number
  title: string
  content: string
  week_number: number | null
  day_number: number | null
  similarity: number
  cited: boolean
}

type AssistantResult = {
  response: string
  sources: Source[]
  focus: { week_number: number | null; day_number: number | null; inferred: boolean }
  retrieval: "ok" | "unavailable"
}

function focusLabel(focus: AssistantResult["focus"]): string | null {
  if (focus.week_number == null) return null
  const where =
    `Week ${focus.week_number}` +
    (focus.day_number != null ? `, Day ${focus.day_number}` : " (all days)")
  return focus.inferred ? `${where} · your current day` : where
}

// A task chunk reads "Week 1, Day 2\nWeekly goal: ...\nTask: ...";
// show the task line rather than repeating the position from the title.
// Material chunks are long passages: show their beginning.
function sourceSnippet(content: string): string {
  const taskLine = content.split("\n").find((l) => l.startsWith("Task: "))
  if (taskLine) return taskLine.slice("Task: ".length)
  const flat = content.replace(/\s+/g, " ").trim()
  return flat.length > 140 ? `${flat.slice(0, 140)}…` : flat
}

export default function AssistantPage() {
  const [question, setQuestion] = useState("")
  const [result, setResult] = useState<AssistantResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([])
  const [selectedRoadmap, setSelectedRoadmap] = useState<Roadmap | null>(null)

  // Empty = let the backend pick the user's current week/day from their progress
  const [week, setWeek] = useState<number | "">("")
  const [day, setDay] = useState<number | "">("")

  // Load the logged-in user's roadmaps (the backend reads the user from the token)
  useEffect(() => {
    apiJson<Roadmap[]>("/roadmaps")
      .then((data) => {
        setRoadmaps(data)
        if (data.length) setSelectedRoadmap(data[0])
      })
      .catch((err) => console.error("Failed to load roadmaps", err))
  }, [])

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault()
    if (question.trim().length < 3 || !selectedRoadmap) return

    setIsLoading(true)
    setResult(null)
    setError(null)

    const payload: {
      roadmap_id: number
      input_data: string
      week_number?: number
      day_number?: number
    } = {
      roadmap_id: selectedRoadmap.roadmap_id,
      input_data: question.trim(),
    }

    if (week) payload.week_number = week
    if (day) payload.day_number = day

    try {
      setResult(
        await apiJson<AssistantResult>("/ask-assistant", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      )
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "That roadmap no longer exists."
          : err instanceof ApiError && err.status === 502
            ? "The assistant is unavailable right now. Please try again in a minute."
            : "Something went wrong. Please try again."
      )
    } finally {
      setIsLoading(false)
    }
  }

  const citedSources = result?.sources.filter((s) => s.cited) ?? []
  const focus = result ? focusLabel(result.focus) : null

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-black pb-12">
      <Navigation />

      <div className="max-w-3xl mx-auto px-6 py-12 space-y-6">
        {/* 🤖 Header */}
        <div className="glass-card p-6 text-center">
          <div className="text-5xl mb-2">🤖</div>
          <h1 className="text-3xl font-bold text-zinc-50">
            AI Learning Assistant
          </h1>
          <p className="text-zinc-400 mt-2">
            Ask anything about your roadmap. It knows where you are and cites
            the parts of your plan and your materials it used.
          </p>
          {selectedRoadmap && (
            <Link
              href={`/roadmap/${selectedRoadmap.roadmap_id}/materials`}
              className="inline-block mt-3 text-sm text-blue-400 hover:text-blue-300"
            >
              📚 Add notes, PDFs or links for better answers →
            </Link>
          )}
        </div>

        {/* Context Selectors */}
        <div className="glass-card p-4 space-y-4">
          <select
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-zinc-100"
            value={selectedRoadmap?.roadmap_id ?? ""}
            onChange={(e) =>
              setSelectedRoadmap(
                roadmaps.find(
                  (r) => r.roadmap_id === Number(e.target.value)
                ) || null
              )
            }
          >
            {roadmaps.map((r) => (
              <option key={r.roadmap_id} value={r.roadmap_id}>
                {r.description}
              </option>
            ))}
          </select>

          {/* Week + Day (optional: default is the user's current day) */}
          <div className="flex gap-4">
            <select
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-zinc-100"
              value={week}
              onChange={(e) =>
                setWeek(e.target.value ? Number(e.target.value) : "")
              }
            >
              <option value="">Current week (auto)</option>
              {selectedRoadmap &&
                Array.from(
                  { length: selectedRoadmap.duration_weeks },
                  (_, i) => i + 1
                ).map((w) => (
                  <option key={w} value={w}>
                    Week {w}
                  </option>
                ))}
            </select>

            <select
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-zinc-100"
              value={day}
              onChange={(e) =>
                setDay(e.target.value ? Number(e.target.value) : "")
              }
            >
              <option value="">{week ? "All days" : "Current day (auto)"}</option>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  Day {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Question */}
        <form onSubmit={handleAsk} className="glass-card p-6 space-y-4">
          <textarea
            rows={4}
            maxLength={2000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. What should I focus on today? When do I learn joins?"
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 text-zinc-100"
          />

          <button
            type="submit"
            disabled={isLoading || question.trim().length < 3 || !selectedRoadmap}
            className="w-full py-3 bg-blue-600 rounded-lg text-white font-semibold disabled:bg-zinc-700 disabled:cursor-not-allowed"
          >
            {isLoading ? "Thinking…" : "Ask AI"}
          </button>
        </form>

        {error && (
          <div className="glass-card p-6">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {result && (
          <div className="glass-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-semibold text-zinc-50">Response</h3>
              {focus && (
                <span className="text-xs px-2 py-1 rounded bg-blue-600/20 text-blue-300">
                  {focus}
                </span>
              )}
            </div>

            <p className="text-zinc-300 whitespace-pre-wrap">{result.response}</p>

            {citedSources.length > 0 && (
              <div className="border-t border-zinc-800 pt-4">
                <h4 className="text-sm font-semibold text-zinc-400 mb-2">Sources</h4>
                <ul className="space-y-2">
                  {citedSources.map((s) => (
                    <li key={s.n} className="text-sm text-zinc-400">
                      <span className="text-blue-400 font-mono mr-2">[{s.n}]</span>
                      <span className="text-zinc-300">{s.title}</span>
                      <span className="text-zinc-500"> · {sourceSnippet(s.content)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.retrieval === "unavailable" && (
              <p className="text-xs text-zinc-500">
                Search over your roadmap is temporarily unavailable, so this answer
                uses only your current tasks.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
