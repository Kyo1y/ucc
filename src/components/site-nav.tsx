"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { Menu, X } from "lucide-react"
import { Wordmark } from "@/components/brand"
import { OpenWelcome } from "@/components/site/welcome"
import { cn } from "@/lib/utils"

const links = [
  { href: "/work", label: "Our work" },
  { href: "/people", label: "People" },
  { href: "/partner", label: "Partner with us" },
  { href: "/join", label: "Join" },
]

export function SiteNav() {
  const path = usePathname()
  const [open, setOpen] = useState(false)
  return (
    <header className="glass sticky top-0 z-40 border-b border-black/[0.06]">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="Home" onClick={() => setOpen(false)}>
          <Wordmark />
        </Link>
        <div className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "text-[13px] text-foreground/70 transition hover:text-foreground",
                path.startsWith(l.href) && "text-foreground",
              )}
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/hub"
            className="rounded-full bg-foreground px-3.5 py-1.5 text-[13px] font-medium text-background transition hover:bg-foreground/85"
          >
            Member Hub
          </Link>
        </div>
        <button className="-mr-2 p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>
      {open && (
        <div className="animate-in fade-in slide-in-from-top-2 border-t border-black/[0.06] px-5 pt-2 pb-6 md:hidden">
          {[...links, { href: "/track", label: "Track a request" }, { href: "/hub", label: "Member Hub" }].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block border-b border-black/[0.05] py-3.5 text-[17px] font-medium"
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-black/[0.06] bg-secondary/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 text-[13px] text-muted-foreground sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Wordmark className="text-foreground" />
          <p className="mt-3 max-w-xs leading-relaxed">
            Union College students delivering pro bono consulting to the non-profits and small businesses of the Capital Region.
          </p>
        </div>
        <div className="space-y-2">
          <p className="font-medium text-foreground">Explore</p>
          <Link className="block hover:text-foreground" href="/work">Our work</Link>
          <Link className="block hover:text-foreground" href="/people">People &amp; alumni</Link>
          <Link className="block hover:text-foreground" href="/track">Track a request</Link>
          <OpenWelcome className="block text-left hover:text-foreground" />
        </div>
        <div className="space-y-2">
          <p className="font-medium text-foreground">Contact</p>
          <a className="block hover:text-foreground" href="mailto:ucconsulting@union.edu">ucconsulting@union.edu</a>
          <p>Union College, Schenectady, NY</p>
        </div>
      </div>
    </footer>
  )
}
