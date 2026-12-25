"use client"

import type React from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Navigation } from "@/components/nav"
import { apiFetch, apiJson, ApiError } from "@/lib/api"

type Material = {
  document_id: number
  title: string
  source_type: "pdf" | "md" | "txt" | "url"
  source_url: string | null
  status: "processing" | "ready" | "failed"
  error: string | null
  chunk_count: number
  created_at: string
}

const MAX_MB = 10
const ICONS: Record<Material["source_type"], string> = { pdf: "📕", md: "📝", txt: "📄", url: "🔗" }

function StatusBadge({ m }: { m: Material }) {
  if (m.status === "ready")
    return <span className="text-xs px-2 py-0.5 rounded bg-green-600/20 text-green-400">Ready · {m.chunk_count} sections</span>
  if (m.status === "failed")
    return <span className="text-xs px-2 py-0.5 rounded bg-red-600/20 text-red-400">Failed</span>
  return (
    <span className="text-xs px-2 py-0.5 rounded bg-blue-600/20 text-blue-300 inline-flex items-center gap-1">
      <span className="w-3 h-3 border-2 border-blue-300/30 border-t-blue-300 rounded-full animate-spin" />
      Processing
    </span>
  )
}

export default function MaterialsPage() {
  const { id: roadmapId } = useParams<{ id: string }>()
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [url, setUrl] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      setMaterials(await apiJson<Material[]>(`/roadmap/${roadmapId}/documents`))
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? "Roadmap not found." : "Could not load materials.")
    } finally {
      setLoading(false)
    }
  }, [roadmapId])

  useEffect(() => {
    load()
  }, [load])

  // While anything is processing, refresh every 3 seconds.
  const processing = materials.some((m) => m.status === "processing")
  useEffect(() => {
    if (!processing) return
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [processing, load])

  const submit = async (request: () => Promise<Response>) => {
    setBusy(true)
    setError(null)
    try {
      const res = await request()
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        const detail = typeof body?.detail === "string" ? body.detail : null
        setError(detail ?? `Upload failed (${res.status}).`)
        return false
      }
      await load()
      return true
    } catch {
      setError("Upload failed. Please try again.")
      return false
    } finally {
      setBusy(false)
    }
  }

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = "" // allow re-selecting the same file
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Files can be at most ${MAX_MB} MB.`)
      return
    }
    const form = new FormData()
    form.append("file", file)
    await submit(() => apiFetch(`/roadmap/${roadmapId}/documents`, { method: "POST", body: form }))
  }

  const addUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) return
    const ok = await submit(() =>
      apiFetch(`/roadmap/${roadmapId}/documents/url`, {
        method: "POST",
        body: JSON.stringify({ url: url.trim() }),
      })
    )
    if (ok) setUrl("")
  }

  const remove = async (m: Material) => {
    if (!confirm(`Remove "${m.title}"? The assistant will stop using it.`)) return
    const res = await apiFetch(`/documents/${m.document_id}`, { method: "DELETE" })
    if (res.ok) setMaterials((prev) => prev.filter((x) => x.document_id !== m.document_id))
    else setError("Could not remove the material. Please try again.")
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-black pb-12">
      <Navigation />

      <div className="max-w-4xl mx-auto px-6 py-12 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-zinc-50 mb-2">Learning Materials</h1>
            <p className="text-zinc-400">
              Add your notes, PDFs and useful web pages. The assistant searches them
              together with your roadmap and cites them in its answers.
            </p>
          </div>
          <Link href={`/roadmap/${roadmapId}/weeks`} className="text-sm text-blue-400 hover:text-blue-300 whitespace-nowrap">
            ← Back to roadmap
          </Link>
        </div>

        {/* Add materials */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.md,.markdown,.txt"
              onChange={uploadFile}
              className="hidden"
            />
            <button
              onClick={() => fileInput.current?.click()}
              disabled={busy}
              className="px-4 py-2 bg-blue-600 rounded-lg text-white font-semibold disabled:bg-zinc-700"
            >
              {busy ? "Uploading…" : "Upload file"}
            </button>
            <p className="text-xs text-zinc-500">PDF, Markdown or text · up to {MAX_MB} MB</p>
          </div>

          <form onSubmit={addUrl} className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://… (article, documentation page or PDF link)"
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-zinc-100"
            />
            <button
              type="submit"
              disabled={busy || !url.trim()}
              className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-white font-semibold disabled:opacity-50"
            >
              Add link
            </button>
          </form>

          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>

        {/* List */}
        {loading ? (
          <p className="text-zinc-400">Loading materials…</p>
        ) : materials.length === 0 ? (
          <div className="glass-card p-6 text-center text-zinc-400">
            No materials yet. Upload your notes to get answers grounded in them.
          </div>
        ) : (
          <ul className="space-y-3">
            {materials.map((m) => (
              <li key={m.document_id} className="glass-card p-4 flex items-start gap-4">
                <span className="text-2xl">{ICONS[m.source_type]}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-zinc-100 font-medium truncate">{m.title}</p>
                    <StatusBadge m={m} />
                  </div>
                  {m.source_url && m.source_url !== m.title && (
                    <p className="text-xs text-zinc-500 truncate">{m.source_url}</p>
                  )}
                  {m.status === "failed" && m.error && (
                    <p className="text-sm text-red-400 mt-1">{m.error}</p>
                  )}
                </div>
                <button onClick={() => remove(m)} className="text-xs text-zinc-500 hover:text-red-400">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
