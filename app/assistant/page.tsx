"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { apiJson, ApiError } from "@/lib/api"
import type { Roadmap } from "@/lib/types"
import { PageShell } from "@/components/page-shell"
import { Markdown } from "@/components/markdown"

type Source = {
  n: number
  title: string
  content: string
  week_number: number | null
  day_number: number | null
  page: number | null
  similarity: number | null // null for the current day's tasks
  in_focus?: boolean
  cited: boolean
}

type AssistantResult = {
  response: string
  sources: Source[]
  focus: { week_number: number | null; day_number: number | null; inferred: boolean }
  retrieval: "ok" | "unavailable"
}

type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; result: AssistantResult }
  | { role: "error"; text: string }

const EXAMPLES = [
  "What should I focus on today?",
  "Summarize what I've learned so far",
  "What's coming up next week?",
  "Explain today's topic with an example",
]

function focusLabel(focus: AssistantResult["focus"]): string | null {
  if (focus.week_number == null) return null
  const where = `Week ${focus.week_number}` + (focus.day_number != null ? `, Day ${focus.day_number}` : "")
  return focus.inferred ? `${where} · your current day` : where
}

// Task chunks read "Week 1, Day 2\nWeekly goal: ...\nTask: ..." → show the task.
// Material chunks are passages → show their beginning.
function sourceSnippet(content: string): string {
  const taskLine = content.split("\n").find((l) => l.startsWith("Task: "))
  if (taskLine) return taskLine.slice("Task: ".length)
  const flat = content.replace(/\s+/g, " ").trim()
  return flat.length > 140 ? `${flat.slice(0, 140)}…` : flat
}

function AssistantMessage({ result }: { result: AssistantResult }) {
  const cited = result.sources.filter((s) => s.cited)
  const focus = focusLabel(result.focus)
  return (
    <div className="glass-card p-4 sm:p-5 space-y-3">
      {focus && (
        <span className="inline-block text-xs px-2 py-0.5 rounded bg-blue-600/20 text-blue-300">{focus}</span>
      )}
      <Markdown text={result.response} />
      {cited.length > 0 && (
        <div className="border-t border-zinc-800 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400 mb-2">Sources</p>
          <ul className="space-y-1.5">
            {cited.map((s) => (
              <li key={s.n} className="text-sm text-zinc-400">
                <span className="text-blue-400 font-mono mr-2">[{s.n}]</span>
                <span className="text-zinc-300">{s.title}</span>
                <span className="text-zinc-400"> · {sourceSnippet(s.content)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.retrieval === "unavailable" && (
        <p className="text-xs text-zinc-400">
          Search over your roadmap was unavailable, so this answer uses only your current tasks.
        </p>
      )}
    </div>
  )
}

function Thinking() {
  return (
    <div className="glass-card px-5 py-4 inline-flex items-center gap-1.5" aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-2 h-2 rounded-full bg-blue-400 animate-bounce"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  )
}

export default function AssistantPage() {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([])
  const [roadmapId, setRoadmapId] = useState<number | null>(null)
  const [loadingRoadmaps, setLoadingRoadmaps] = useState(true)
  const [question, setQuestion] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    apiJson<Roadmap[]>("/roadmaps")
      .then((data) => {
        setRoadmaps(data)
        if (data.length) setRoadmapId(data[0].roadmap_id)
      })
      .catch((err) => console.error("Failed to load roadmaps", err))
      .finally(() => setLoadingRoadmaps(false))
  }, [])

  // Keep the newest message in view (the sentinel's scroll margin keeps it
  // clear of the sticky message box)
  useEffect(() => {
    if (messages.length || isLoading) bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, isLoading])

  // Grow the message box with its content, up to ~6 lines
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = "auto"
    const max = 160
    el.style.height = `${Math.min(el.scrollHeight, max)}px`
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden"
  }, [question])

  const ask = async (text: string) => {
    const q = text.trim()
    if (q.length < 3 || !roadmapId || isLoading) return
    setQuestion("")
    setMessages((m) => [...m, { role: "user", text: q }])
    setIsLoading(true)
    try {
      // No week/day: the backend works out the user's current day and
      // searches the whole roadmap (and materials) by meaning.
      const result = await apiJson<AssistantResult>("/ask-assistant", {
        method: "POST",
        body: JSON.stringify({ roadmap_id: roadmapId, input_data: q }),
      })
      setMessages((m) => [...m, { role: "assistant", result }])
    } catch (err) {
      const text =
        err instanceof ApiError && err.status === 404
          ? "That roadmap no longer exists."
          : err instanceof ApiError && err.status === 502
            ? "The assistant is unavailable right now. Please try again in a minute."
            : "Something went wrong. Please try again."
      setMessages((m) => [...m, { role: "error", text }])
    } finally {
      setIsLoading(false)
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      ask(question)
    }
  }

  const switchRoadmap = (id: number) => {
    setRoadmapId(id)
    setMessages([]) // answers belong to one roadmap
  }

  return (
    <PageShell width="max-w-3xl">
      <div className="fade-up text-center mb-6">
        <div className="text-4xl mb-2">🤖</div>
        <h1 className="text-3xl sm:text-4xl font-bold text-zinc-50 tracking-tight">AI Learning Assistant</h1>
        <p className="text-zinc-400 mt-2">
          Knows where you are in your roadmap and cites the tasks and materials it used.
        </p>
      </div>

      {/* Roadmap picker */}
      <div className="fade-up glass-card p-3 sm:p-4 mb-6 flex flex-col sm:flex-row sm:items-center gap-3" style={{ ["--i" as string]: 1 }}>
        {loadingRoadmaps ? (
          <div className="skeleton h-10 flex-1" />
        ) : roadmaps.length === 0 ? (
          <p className="text-sm text-zinc-400 flex-1">
            You have no roadmaps yet. <Link href="/generate" className="text-blue-400 hover:text-blue-300">Create one</Link> to start asking.
          </p>
        ) : (
          <select
            className="field flex-1 py-2"
            value={roadmapId ?? ""}
            onChange={(e) => switchRoadmap(Number(e.target.value))}
            aria-label="Roadmap"
          >
            {roadmaps.map((r) => (
              <option key={r.roadmap_id} value={r.roadmap_id}>
                {r.description}
              </option>
            ))}
          </select>
        )}
        {roadmapId && (
          <Link href={`/roadmap/${roadmapId}/materials`} className="btn-ghost shrink-0">
            📚 Materials
          </Link>
        )}
      </div>

      {/* Conversation */}
      <div className="space-y-4 mb-6" aria-live="polite">
        {messages.length === 0 && roadmapId && (
          <div className="fade-up flex flex-wrap justify-center gap-2" style={{ ["--i" as string]: 2 }}>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => ask(ex)}
                className="text-sm px-3 py-1.5 rounded-full border border-zinc-700/70 text-zinc-300 hover:border-blue-500/60 hover:text-white hover:bg-blue-600/10 transition-all"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="fade-up flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-blue-600 px-4 py-2.5 text-white whitespace-pre-wrap">
                {m.text}
              </p>
            </div>
          ) : m.role === "assistant" ? (
            <div key={i} className="fade-up max-w-[95%]">
              <AssistantMessage result={m.result} />
            </div>
          ) : (
            <div key={i} className="fade-up glass-card p-4 text-red-400 text-sm">{m.text}</div>
          )
        )}

        {isLoading && (
          <div className="fade-up">
            <Thinking />
          </div>
        )}
        <div ref={bottom} className="scroll-mb-36" />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
        }}
        className="sticky bottom-4 glass-card p-2 sm:p-3 flex items-end gap-2 shadow-2xl shadow-black/40"
      >
        <textarea
          ref={box}
          rows={1}
          maxLength={2000}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={!roadmapId}
          placeholder={roadmapId ? "Ask about your roadmap…" : "Create a roadmap first"}
          aria-label="Your question"
          className="flex-1 min-w-0 resize-none overflow-hidden bg-transparent px-3 py-2.5 text-zinc-100 placeholder-zinc-400 focus:outline-none [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent]"
        />
        <button
          type="submit"
          disabled={isLoading || question.trim().length < 3 || !roadmapId}
          className="btn-primary px-4"
          aria-label="Send"
        >
          {isLoading ? "…" : "Send"}
        </button>
      </form>
      <p className="hidden sm:block text-center text-xs text-zinc-400 mt-2">
        Enter to send · Shift+Enter for a new line
      </p>
    </PageShell>
  )
}
