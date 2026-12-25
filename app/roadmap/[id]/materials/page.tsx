"use client"

import type React from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { apiFetch, apiJson, ApiError } from "@/lib/api"
import { PageHeader, PageShell, Spinner } from "@/components/page-shell"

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
const ACCEPT = [".pdf", ".md", ".markdown", ".txt"]
const ICONS: Record<Material["source_type"], string> = { pdf: "📕", md: "📝", txt: "📄", url: "🔗" }

function StatusBadge({ m }: { m: Material }) {
  if (m.status === "ready")
    return <span className="text-xs px-2 py-0.5 rounded bg-green-600/20 text-green-400">Ready · {m.chunk_count} section{m.chunk_count === 1 ? "" : "s"}</span>
  if (m.status === "failed")
    return <span className="text-xs px-2 py-0.5 rounded bg-red-600/20 text-red-400">Failed</span>
  return (
    <span className="text-xs px-2 py-0.5 rounded bg-blue-600/20 text-blue-300 inline-flex items-center gap-1.5">
      <Spinner className="w-3 h-3" /> Processing
    </span>
  )
}

export default function MaterialsPage() {
  const { id: roadmapId } = useParams<{ id: string }>()
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<"file" | "link" | null>(null)
  const [dragging, setDragging] = useState(false)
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

  const submit = async (kind: "file" | "link", request: () => Promise<Response>) => {
    setBusy(kind)
    setError(null)
    try {
      const res = await request()
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        setError(typeof body?.detail === "string" ? body.detail : `Upload failed (${res.status}).`)
        return false
      }
      await load()
      return true
    } catch {
      setError("Upload failed. Please try again.")
      return false
    } finally {
      setBusy(null)
    }
  }

  const uploadFile = async (file: File | undefined) => {
    if (!file) return
    if (!ACCEPT.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      setError("Upload a PDF, Markdown (.md) or text (.txt) file.")
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Files can be at most ${MAX_MB} MB.`)
      return
    }
    const form = new FormData()
    form.append("file", file)
    await submit("file", () => apiFetch(`/roadmap/${roadmapId}/documents`, { method: "POST", body: form }))
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (busy === null) uploadFile(e.dataTransfer.files?.[0])
  }

  const addUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) return
    const ok = await submit("link", () =>
      apiFetch(`/roadmap/${roadmapId}/documents/url`, { method: "POST", body: JSON.stringify({ url: url.trim() }) })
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
    <PageShell width="max-w-4xl">
      <Link href={`/roadmap/${roadmapId}/weeks`} className="fade-up inline-block text-sm text-zinc-400 hover:text-zinc-300 transition-colors mb-4">
        ← Back to roadmap
      </Link>

      <PageHeader
        title="Learning materials"
        subtitle="Add your notes, PDFs and useful web pages. The assistant searches them together with your roadmap and cites them in its answers."
      />

      <div className="fade-up glass-card p-5 sm:p-6 space-y-5 mb-8" style={{ ["--i" as string]: 1 }}>
        {/* Drop zone (also a button for keyboard and touch) */}
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          disabled={busy !== null}
          className={`w-full rounded-xl border-2 border-dashed px-6 py-8 text-center transition-all duration-200 ${
            dragging
              ? "border-blue-500 bg-blue-600/10 scale-[1.01]"
              : "border-zinc-700 hover:border-zinc-500 hover:bg-zinc-800/30"
          } disabled:opacity-60`}
        >
          <div className="text-3xl mb-2">{busy === "file" ? "⏳" : "📤"}</div>
          <p className="text-zinc-200 font-medium">
            {busy === "file" ? "Uploading…" : dragging ? "Drop to upload" : "Drag a file here, or click to choose"}
          </p>
          <p className="text-xs text-zinc-400 mt-1">PDF, Markdown or text · up to {MAX_MB} MB</p>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT.join(",")}
          onChange={(e) => {
            uploadFile(e.target.files?.[0])
            e.target.value = "" // allow re-selecting the same file
          }}
          className="hidden"
        />

        <div className="flex items-center gap-3 text-zinc-400 text-xs">
          <div className="flex-1 h-px bg-zinc-800" /> OR ADD A LINK <div className="flex-1 h-px bg-zinc-800" />
        </div>

        <form onSubmit={addUrl} className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://… (article, documentation page or PDF link)"
            className="field flex-1"
          />
          <button type="submit" disabled={busy !== null || !url.trim()} className="btn-ghost">
            {busy === "link" ? "Adding…" : "Add link"}
          </button>
        </form>

        {error && <p className="text-sm text-red-400 animate-in fade-in">{error}</p>}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => <div key={i} className="skeleton h-16" />)}
        </div>
      ) : materials.length === 0 ? (
        <div className="glass-card p-8 text-center text-zinc-400 fade-up">
          No materials yet. Upload your notes to get answers grounded in them.
        </div>
      ) : (
        <ul className="space-y-3">
          {materials.map((m, i) => (
            <li
              key={m.document_id}
              className="glass-card fade-up p-4 flex items-start gap-4 transition-colors"
              style={{ ["--i" as string]: i }}
            >
              <span className="text-2xl">{ICONS[m.source_type]}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-zinc-100 font-medium truncate max-w-full">{m.title}</p>
                  <StatusBadge m={m} />
                </div>
                {m.source_url && m.source_url !== m.title && (
                  <p className="text-xs text-zinc-400 truncate">{m.source_url}</p>
                )}
                {m.status === "failed" && m.error && <p className="text-sm text-red-400 mt-1">{m.error}</p>}
              </div>
              <button onClick={() => remove(m)} className="text-xs text-zinc-400 hover:text-red-400 transition-colors">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  )
}
