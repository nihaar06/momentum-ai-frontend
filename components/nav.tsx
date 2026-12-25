"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { supabase } from "@/lib/supabase"

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/generate", label: "Generate" },
  { href: "/assistant", label: "Assistant" },
]

export function Navigation() {
  const pathname = usePathname()
  // The menu remembers the page it was opened on, so it closes itself after navigating
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname

  // Roadmap pages belong to the Dashboard section
  const isActive = (href: string) =>
    pathname === href || (href === "/dashboard" && pathname.startsWith("/roadmap"))

  const logout = async () => {
    await supabase.auth.signOut()
    window.location.href = "/login"
  }

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-zinc-800/60 bg-zinc-950/70 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link
          href="/dashboard"
          className="font-bold text-xl tracking-tight text-zinc-50 hover:text-blue-400 transition-colors"
        >
          Momentum<span className="text-blue-500">.</span>
        </Link>

        {/* Desktop */}
        <div className="hidden sm:flex items-center gap-8">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`nav-link py-5 ${isActive(l.href) ? "active" : ""}`}>
              {l.label}
            </Link>
          ))}
          <button onClick={logout} className="text-sm text-zinc-500 hover:text-red-400 transition-colors">
            Logout
          </button>
        </div>

        {/* Mobile toggle */}
        <button
          onClick={() => setOpenOn(open ? null : pathname)}
          className="sm:hidden p-2 -mr-2 text-zinc-300 hover:text-white"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      <div
        className={`sm:hidden overflow-hidden transition-[max-height,opacity] duration-300 ease-out ${
          open ? "max-h-64 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-4 pb-4 pt-1 space-y-1 border-t border-zinc-800/60">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`block rounded-lg px-3 py-2.5 transition-colors ${
                isActive(l.href) ? "bg-blue-600/15 text-blue-300" : "text-zinc-300 hover:bg-zinc-800/70"
              }`}
            >
              {l.label}
            </Link>
          ))}
          <button
            onClick={logout}
            className="block w-full text-left rounded-lg px-3 py-2.5 text-zinc-400 hover:bg-zinc-800/70 hover:text-red-400 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  )
}
