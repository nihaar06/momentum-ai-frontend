// lib/activity.ts — daily activity, streaks and heatmap layout.
// Everything uses the viewer's LOCAL calendar day, so a task finished at
// 11pm counts for that evening, not for "tomorrow in UTC".
import type { Task } from "@/lib/types"

/** "YYYY-MM-DD" of a date in local time. */
export function dayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

/** Completed tasks per local day. */
export function countByDay(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const t of tasks) {
    if (!t.completed || !t.completed_at) continue
    const key = dayKey(new Date(t.completed_at))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** Consecutive active days ending today — or yesterday, so a streak isn't
 *  shown as broken in the morning before today's first task. */
export function currentStreak(counts: Map<string, number>, today = new Date()): number {
  let cursor = counts.has(dayKey(today)) ? today : addDays(today, -1)
  let streak = 0
  while (counts.has(dayKey(cursor))) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function longestStreak(counts: Map<string, number>): number {
  const days = [...counts.keys()].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const key of days) {
    const [y, m, d] = key.split("-").map(Number)
    const expected = prev ? dayKey(addDays(new Date(y, m - 1, d), -1)) : null
    run = prev && prev === expected ? run + 1 : 1
    best = Math.max(best, run)
    prev = key
  }
  return best
}

export type HeatCell = { key: string; date: Date; count: number; level: 0 | 1 | 2 | 3 | 4; future: boolean }

/** 53 week-columns (Sunday → Saturday), ending with the current week. */
export function heatmapWeeks(counts: Map<string, number>, today = new Date()): HeatCell[][] {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const start = addDays(end, -(52 * 7 + end.getDay()))   // Sunday, 52 weeks back
  const max = Math.max(0, ...counts.values())

  const level = (count: number): HeatCell["level"] => {
    if (count === 0 || max === 0) return 0
    return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as HeatCell["level"]
  }

  const weeks: HeatCell[][] = []
  for (let d = start; d <= addDays(end, 6 - end.getDay()); d = addDays(d, 1)) {
    if (d.getDay() === 0) weeks.push([])
    const key = dayKey(d)
    const count = counts.get(key) ?? 0
    weeks[weeks.length - 1].push({ key, date: d, count, level: level(count), future: d > end })
  }
  return weeks
}

/** Column index → month label, placed where a month starts (GitHub style). */
export function monthLabels(weeks: HeatCell[][]): { col: number; label: string }[] {
  const candidates: { col: number; label: string }[] = []
  let prevMonth = -1
  weeks.forEach((week, col) => {
    const month = week[0].date.getMonth()
    if (month !== prevMonth) {
      candidates.push({ col, label: week[0].date.toLocaleString(undefined, { month: "short" }) })
      prevMonth = month
    }
  })
  // A label needs ~3 columns of room; drop one that would overlap the next.
  return candidates.filter((c, i) => i === candidates.length - 1 || candidates[i + 1].col - c.col >= 3)
}

/** The tasks of each roadmap's current day (first unfinished day in order). */
export function currentDayTasks(tasks: Task[]): Task[] {
  const byRoadmap = new Map<number, Task[]>()
  for (const t of tasks) byRoadmap.set(t.roadmap_id, [...(byRoadmap.get(t.roadmap_id) ?? []), t])

  const result: Task[] = []
  for (const list of byRoadmap.values()) {
    const ordered = [...list].sort((a, b) => a.week_number - b.week_number || a.day_number - b.day_number)
    const next = ordered.find((t) => !t.completed)
    if (!next) continue
    result.push(...ordered.filter((t) => t.week_number === next.week_number && t.day_number === next.day_number))
  }
  return result
}
