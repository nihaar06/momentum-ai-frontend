"use client"

import { useState } from "react"
import Link from "next/link"
import { supabase } from "@/lib/supabase"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // -----------------------------
  // Magic link login
  // -----------------------------
  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    })

    setLoading(false)

    if (error) {
      setError(error.message)
    } else {
      setSubmitted(true)
    }
  }

  // -----------------------------
  // Google OAuth login
  // -----------------------------
  const signInWithGoogle = async () => {
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <div className="page-bg flex items-center justify-center px-4 sm:px-6 py-10">
      <div className="w-full max-w-md animate-in fade-in duration-700">
        {/* Header */}
        <div className="text-center mb-10">
          <Link
            href="/login"
            className="inline-block font-bold text-2xl tracking-tight text-zinc-50 hover:text-blue-400 transition-colors mb-6"
          >
            Momentum<span className="text-blue-500">.</span>
          </Link>

          <h1 className="text-3xl font-bold text-zinc-50 mb-2">
            Sign in to Momentum-AI
          </h1>
          <p className="text-zinc-400">
            Choose a sign-in method to continue
          </p>
        </div>

        {/* Login Card */}
        <div className="glass-card fade-up p-6 sm:p-8 mb-6 space-y-6" style={{ ["--i" as string]: 1 }}>
          {/* Google Login */}
          <button
            onClick={signInWithGoogle}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-white text-black font-medium hover:bg-zinc-200 transition disabled:opacity-50"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
            </svg>
            Continue with Google
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 text-zinc-400 text-xs">
            <div className="flex-1 h-px bg-zinc-800" />
            OR
            <div className="flex-1 h-px bg-zinc-800" />
          </div>

          {/* Magic Link */}
          {submitted ? (
            <div className="text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center mb-4">
                <svg
                  className="w-6 h-6 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>

              <h2 className="text-xl font-semibold text-zinc-50 mb-2">
                Check your email
              </h2>
              <p className="text-zinc-400 text-sm">
                We sent a magic link to{" "}
                <span className="text-zinc-200 font-medium">{email}</span>
              </p>

              <button
                onClick={() => {
                  setSubmitted(false)
                  setEmail("")
                }}
                className="mt-6 text-blue-400 hover:text-blue-300 text-sm font-medium"
              >
                Use a different email
              </button>
            </div>
          ) : (
            <form onSubmit={handleMagicLink} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  disabled={loading}
                  className="field disabled:opacity-50"
                />
              </div>

              {error && (
                <p className="text-sm text-red-400">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="btn-primary w-full"
              >
                {loading ? "Sending…" : "Send magic link"}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-zinc-400 text-xs">
          Secure authentication powered by Supabase
        </p>
      </div>
    </div>
  )
}
