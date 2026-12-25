"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { heatmapWeeks, monthLabels, type HeatCell } from "@/lib/activity"

const GAP = 3
const MIN_CELL = 10 // below this the grid scrolls sideways (phones)
const MAX_CELL = 16
const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""]

type Tip = { x: number; y: number; text: string }

function describe(cell: HeatCell): string {
  const date = cell.date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
  if (cell.count === 0) return `No tasks completed on ${date}`
  return `${cell.count} task${cell.count === 1 ? "" : "s"} completed on ${date}`
}

/** GitHub-style contribution graph of completed tasks per day. */
export function ActivityHeatmap({ counts }: { counts: Map<string, number> }) {
  const weeks = useMemo(() => heatmapWeeks(counts), [counts])
  const months = useMemo(() => monthLabels(weeks), [weeks])
  const total = useMemo(() => weeks.flat().reduce((sum, c) => sum + (c.future ? 0 : c.count), 0), [weeks])

  const scroller = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const [cellSize, setCellSize] = useState(11)

  // Size the cells so the year fills the card on wide screens.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const fit = () => {
      const n = weeks.length
      const ideal = Math.floor((el.clientWidth - (n - 1) * GAP) / n)
      setCellSize(Math.max(MIN_CELL, Math.min(MAX_CELL, ideal)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [weeks.length])

  // On narrow screens, start scrolled to the most recent weeks.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [weeks, cellSize])

  // The tooltip is positioned in viewport coordinates (position: fixed) so the
  // scroll container can't clip it; hide it when anything scrolls.
  useEffect(() => {
    const hide = () => setTip(null)
    window.addEventListener("scroll", hide, true)
    return () => window.removeEventListener("scroll", hide, true)
  }, [])

  const show = (cell: HeatCell, target: HTMLElement) => {
    const rect = target.getBoundingClientRect()
    setTip({
      x: rect.left + rect.width / 2,
      y: rect.top,
      text: describe(cell),
    })
  }

  const CELL = cellSize
  const step = CELL + GAP

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2 className="text-lg font-semibold text-zinc-50">
          {total} task{total === 1 ? "" : "s"} completed in the last year
        </h2>
      </div>

      <div className="flex gap-2">
        {/* Weekday labels stay put while the grid scrolls */}
        <div className="flex flex-col text-[10px] text-zinc-400 pt-6 shrink-0" style={{ gap: GAP }} aria-hidden="true">
          {DAY_LABELS.map((d, i) => (
            <span key={i} className="leading-none flex items-center" style={{ height: CELL }}>
              {d}
            </span>
          ))}
        </div>

        <div ref={scroller} className="scroll-x relative flex-1 min-w-0 pt-1 pb-2" onMouseLeave={() => setTip(null)}>
          <div className="inline-block" style={{ ["--cell" as string]: `${CELL}px` }}>
            <div>
              {/* Month labels */}
              <div className="relative h-5 text-[10px] text-zinc-400">
                {months.map((m) => (
                  <span key={`${m.col}-${m.label}`} className="absolute top-0" style={{ left: m.col * step }}>
                    {m.label}
                  </span>
                ))}
              </div>

              {/* Grid: one column per week */}
              <div className="heat-grid flex" style={{ gap: GAP }} role="grid" aria-label="Completed tasks per day">
                {weeks.map((week, col) => (
                  <div key={col} className="flex flex-col" style={{ gap: GAP }} role="row">
                    {week.map((cell) =>
                      cell.future ? (
                        <span key={cell.key} style={{ width: CELL, height: CELL }} />
                      ) : (
                        <button
                          key={cell.key}
                          type="button"
                          role="gridcell"
                          aria-label={describe(cell)}
                          className={`heat-cell heat-${cell.level}`}
                          style={{ ["--col" as string]: col }}
                          onMouseEnter={(e) => show(cell, e.currentTarget)}
                          onFocus={(e) => show(cell, e.currentTarget)}
                          onBlur={() => setTip(null)}
                        />
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Portalled to <body>: the card's backdrop-filter would otherwise
            become the containing block of a position: fixed element. */}
          {tip &&
            createPortal(
              <div
                className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100 shadow-lg ring-1 ring-zinc-700 animate-in fade-in duration-150"
                style={{ left: tip.x, top: tip.y - 6 }}
              >
                {tip.text}
              </div>,
              document.body,
            )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mt-3 text-xs text-zinc-400">
        <span>Each square is a day; brighter means more tasks completed.</span>
        <span className="flex items-center gap-1 shrink-0">
          Less
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className={`heat-cell heat-${l} inline-block`} style={{ ["--cell" as string]: "10px" }} />
          ))}
          More
        </span>
      </div>
    </div>
  )
}
