// lib/types.ts — shapes returned by the FastAPI backend

export type Roadmap = {
  roadmap_id: number
  description: string
  duration_weeks: number
  daily_hours: number
  level: string
  created_at?: string
}

export type Task = {
  id: string
  roadmap_id: number
  week_number: number
  day_number: number
  weekly_goal?: string | null
  task_text: string
  effort?: string | null
  category?: string | null
  completed: boolean
  completed_at?: string | null
}

export type WeekSummary = {
  week_number: number
  weekly_goal: string
  total_tasks: number
  completed_tasks: number
  progress: number
}
