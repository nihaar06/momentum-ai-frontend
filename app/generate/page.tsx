"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { apiJson, ApiError } from "@/lib/api"
import { PageShell, Spinner } from "@/components/page-shell"

const LEVELS = [
  { value: "beginner", label: "Beginner", hint: "New to the topic" },
  { value: "intermediate", label: "Intermediate", hint: "Know the basics" },
  { value: "advanced", label: "Advanced", hint: "Going deep" },
]

const EXAMPLES = [
  "Learn SQL for data analysis",
  "Build full-stack apps with Next.js",
  "Fundamentals of machine learning",
  "Get comfortable with system design interviews",
]

// Shown one after another while the LLM writes the plan (~20–40 s)
const STEPS = ["Understanding your goal…", "Planning the weeks…", "Writing daily tasks…", "Almost there…"]

export default function GeneratePage() {
  const router = useRouter()
  const [goal, setGoal] = useState("")
  const [weeks, setWeeks] = useState(4)
  const [hours, setHours] = useState(2)
  const [level, setLevel] = useState("beginner")
  const [isLoading, setIsLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isLoading) return
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 8000)
    return () => clearInterval(timer)
  }, [isLoading])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!goal.trim()) return
    setStep(0)
    setIsLoading(true)
    setError(null)
    try {
      await apiJson("/generate_roadmap", {
        method: "POST",
        body: JSON.stringify({ goal: goal.trim(), duration_weeks: weeks, daily_hours: hours, level }),
      })
      router.push("/dashboard")
    } catch (err) {
      console.error(err)
      setError(
        err instanceof ApiError && err.status === 422
          ? "Please check the form values and try again."
          : "Generating the roadmap failed. Please try again."
      )
      setIsLoading(false)
    }
  }

  return (
    <PageShell width="max-w-2xl">
      <div className="fade-up mb-8 sm:mb-10 text-center">
        <h1 className="text-4xl sm:text-5xl font-bold text-zinc-50 mb-4 leading-tight tracking-tight">
          Create your learning roadmap
        </h1>
        <p className="text-base sm:text-lg text-zinc-400">
          Tell us your goal and we’ll build a personalised, day-by-day plan with AI.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="fade-up glass-card p-5 sm:p-8 space-y-7" style={{ ["--i" as string]: 1 }}>
        <div>
          <label htmlFor="goal" className="block text-sm font-medium text-zinc-200 mb-3">
            What do you want to learn?
          </label>
          <textarea
            id="goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Build full-stack web applications with Next.js and PostgreSQL"
            className="field resize-none"
            rows={3}
            maxLength={300}
            required
            disabled={isLoading}
          />
          <div className="flex flex-wrap gap-2 mt-3">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setGoal(ex)}
                disabled={isLoading}
                className="text-xs px-2.5 py-1 rounded-full border border-zinc-700/70 text-zinc-400 hover:text-white hover:border-blue-500/60 transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label htmlFor="weeks" className="flex justify-between text-sm font-medium text-zinc-200 mb-3">
              Duration <span className="text-blue-300 tabular-nums">{weeks} week{weeks === 1 ? "" : "s"}</span>
            </label>
            <input
              id="weeks"
              type="range"
              min={1}
              max={12}
              value={weeks}
              onChange={(e) => setWeeks(Number(e.target.value))}
              disabled={isLoading}
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <label htmlFor="hours" className="flex justify-between text-sm font-medium text-zinc-200 mb-3">
              Daily time <span className="text-blue-300 tabular-nums">{hours} hour{hours === 1 ? "" : "s"}</span>
            </label>
            {/* Whole hours: the API's daily_hours is an integer */}
            <input
              id="hours"
              type="range"
              min={1}
              max={8}
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              disabled={isLoading}
              className="w-full accent-blue-500"
            />
          </div>
        </div>

        <fieldset>
          <legend className="block text-sm font-medium text-zinc-200 mb-3">Your level</legend>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((l) => (
              <button
                key={l.value}
                type="button"
                onClick={() => setLevel(l.value)}
                disabled={isLoading}
                aria-pressed={level === l.value}
                className={`rounded-lg border px-2 py-3 text-center transition-all duration-200 ${
                  level === l.value
                    ? "border-blue-500 bg-blue-600/15 text-white"
                    : "border-zinc-700/70 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
                }`}
              >
                <span className="block text-sm font-medium">{l.label}</span>
                <span className="hidden sm:block text-xs text-zinc-500 mt-0.5">{l.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button type="submit" disabled={isLoading || !goal.trim()} className="btn-primary w-full py-3">
          {isLoading ? (
            <>
              <Spinner />
              <span key={step} className="animate-in fade-in duration-500">{STEPS[step]}</span>
            </>
          ) : (
            "Generate roadmap"
          )}
        </button>
      </form>
    </PageShell>
  )
}
