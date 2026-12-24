import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// The browser may only call the backend configured in NEXT_PUBLIC_API_URL
// (localhost in dev, Render in production), so the two can never drift apart.
const API_ORIGIN = new URL(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).origin

export function middleware(req: NextRequest) {
  const res = NextResponse.next()

  res.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `connect-src 'self' ${API_ORIGIN} https://*.supabase.co wss://*.supabase.co https://api.supabase.com`,
      "img-src 'self' data: https:",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
    ].join("; ")
  )

  return res
}

export const config = {
  matcher: "/:path*",
}
