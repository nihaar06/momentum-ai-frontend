// lib/api.ts
// Every call to the FastAPI backend goes through apiFetch, which attaches the
// logged-in user's Supabase access token. The backend reads the user from that
// token, so pages never send user_id themselves.
import { supabase } from "@/lib/supabase"

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = "ApiError"
  }
}

function redirectToLogin(): never {
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.href = "/login"
  }
  throw new ApiError(401, "Not logged in")
}

async function accessToken(): Promise<string> {
  // getSession() refreshes an expired access token before returning it.
  const { data } = await supabase.auth.getSession()
  if (!data.session) redirectToLogin()
  return data.session.access_token
}

/** fetch() against the backend, with the user's bearer token attached. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${await accessToken()}`)
  // JSON bodies are strings. FormData (file uploads) must keep the browser's
  // own multipart Content-Type, which carries the boundary.
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers })

  if (res.status === 401) {
    // Token rejected (revoked session, user deleted): start a fresh login.
    await supabase.auth.signOut()
    redirectToLogin()
  }
  return res
}

/** apiFetch + JSON parsing; throws ApiError with the backend's message on failure. */
export async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await apiFetch(path, init)
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (typeof body?.detail === "string") message = body.detail
    } catch {
      // response had no JSON body
    }
    throw new ApiError(res.status, message)
  }
  return res.json() as Promise<T>
}
