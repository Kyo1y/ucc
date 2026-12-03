"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowRight, Building2, GraduationCap, HandHeart, X } from "lucide-react"
import { Mark } from "@/components/brand"

const KEY = "ucc.welcomed"

const paths = [
  { icon: Building2, title: "I run an organization", body: "Non-profit, clinic or small business looking for help", href: "/partner?guide=1" },
  { icon: GraduationCap, title: "I’m a Union student", body: "Interested in joining or already a member", href: "/join?guide=1" },
  { icon: HandHeart, title: "I’m an alum", body: "Want to mentor a team or stay connected", href: "/people?guide=1#mentor" },
]

/** First-visit chooser: one question, three doors. Reopen with `ucc:welcome`. */
export function WelcomeChooser() {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const path = usePathname()

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener("ucc:welcome", show)
    // Only greet first-time visitors on the home page.
    if (path === "/" && !localStorage.getItem(KEY)) {
      const t = setTimeout(show, 900)
      return () => {
        clearTimeout(t)
        window.removeEventListener("ucc:welcome", show)
      }
    }
    return () => window.removeEventListener("ucc:welcome", show)
  }, [path])

  const close = () => {
    localStorage.setItem(KEY, "1")
    setOpen(false)
  }
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/25 p-3 backdrop-blur-sm sm:items-center" onClick={close}>
      <div
        role="dialog"
        aria-modal
        aria-label="Welcome"
        onClick={(e) => e.stopPropagation()}
        className="animate-in fade-in slide-in-from-bottom-6 sm:zoom-in-95 w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl duration-500 sm:p-8"
      >
        <div className="flex items-start justify-between">
          <Mark className="size-9" />
          <button onClick={close} aria-label="Close" className="-mt-1 -mr-1 rounded-full p-2 text-muted-foreground hover:bg-secondary">
            <X className="size-4" />
          </button>
        </div>
        <h2 className="mt-5 text-[28px] leading-tight font-semibold tracking-tight">Welcome to UCC.</h2>
        <p className="mt-1 text-[15px] text-muted-foreground">What brings you here? We’ll take you straight to the right place.</p>
        <ul className="mt-6 space-y-2">
          {paths.map((p) => (
            <li key={p.href}>
              <button
                onClick={() => {
                  close()
                  router.push(p.href)
                }}
                className="group flex w-full items-center gap-4 rounded-2xl bg-secondary/70 p-4 text-left transition hover:bg-accent"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-sm">
                  <p.icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{p.title}</span>
                  <span className="block text-[13px] text-muted-foreground">{p.body}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>
            </li>
          ))}
        </ul>
        <button onClick={close} className="mt-4 w-full py-2 text-[14px] text-muted-foreground hover:text-foreground">
          Just looking around
        </button>
      </div>
    </div>
  )
}

const guides: Record<string, { title: string; steps: string[]; cta?: { label: string; href: string } }> = {
  "/partner": {
    title: "Here’s how it works for partners",
    steps: ["Fill out the short form below (about 5 minutes).", "Save the tracking code you get. Check status anytime.", "We reply within a week to book a scoping call."],
  },
  "/join": {
    title: "Here’s how joining works",
    steps: ["Apply below and pick the projects that interest you.", "We’ll invite you to a quick coffee chat.", "Once you’re in, the Member Hub walks you through everything."],
    cta: { label: "Already a member? Open the Hub", href: "/hub" },
  },
  "/people": {
    title: "Here’s how mentoring works",
    steps: ["Sign up at the bottom of this page.", "We match you to a team in your field.", "Three touchpoints a term, under five hours a month."],
  },
}

/** Three-step guide shown when someone arrives from the welcome chooser. */
export function PathGuide() {
  const params = useSearchParams()
  const path = usePathname()
  const [hidden, setHidden] = useState(false)
  const g = guides[path]
  if (!g || hidden || params.get("guide") !== "1") return null
  return (
    <div className="mx-auto max-w-6xl px-5 pt-6">
      <div className="animate-in fade-in slide-in-from-top-2 relative rounded-3xl bg-foreground p-6 text-background duration-500 sm:p-8">
        <button onClick={() => setHidden(true)} aria-label="Dismiss guide" className="absolute top-4 right-4 rounded-full p-1.5 text-background/60 hover:bg-white/10">
          <X className="size-4" />
        </button>
        <p className="text-[13px] font-medium text-gold">Welcome</p>
        <p className="mt-1 text-xl font-semibold tracking-tight">{g.title}</p>
        <ol className="mt-5 grid gap-4 sm:grid-cols-3">
          {g.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-semibold">{i + 1}</span>
              <span className="text-[15px] leading-snug text-background/80">{s}</span>
            </li>
          ))}
        </ol>
        {g.cta && (
          <Link href={g.cta.href} className="mt-5 inline-block text-[14px] font-medium text-gold">
            {g.cta.label} →
          </Link>
        )}
      </div>
    </div>
  )
}

export function OpenWelcome({ className }: { className?: string }) {
  return (
    <button onClick={() => window.dispatchEvent(new Event("ucc:welcome"))} className={className}>
      New here? Start here
    </button>
  )
}

