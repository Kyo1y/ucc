"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { roleLabel, type Role } from "@/lib/data"
import { useMe } from "@/lib/store"
import { cn } from "@/lib/utils"

type Step = { target?: string; title: string; body: string; roles?: Role[] }

const steps: Step[] = [
  { title: "Welcome to the UCC Hub", body: "Everything about your projects lives here. This 60-second tour shows you around. You can replay it anytime from your account menu." },
  { target: "nav-today", title: "Today is home", body: "Every time you open the Hub you land here: what’s due, what needs attention, and what’s coming up." },
  { target: "nav-projects", title: "Projects", body: "Every project is laid out like its Statement of Work: goals, milestones, tasks, team and check-ins." },
  { target: "tasks", title: "Your tasks", body: "Tap the circle when you finish something. Your PM sees it instantly, so nobody has to ask.", roles: ["analyst", "pm"] },
  { target: "nav-learn", title: "Start with Learn", body: "Fifteen minutes of short lessons on how UCC works and what’s expected of you. Your progress is saved.", roles: ["analyst"] },
  { target: "nav-check-in", title: "The Sunday check-in", body: "Two minutes a week: status, done, next, blocked. It updates the tracker for you and flags blockers to the e-board.", roles: ["pm", "eboard"] },
  { target: "nav-pipeline", title: "Pipeline", body: "New partner requests, student applications and alumni mentor signups land here. Move them forward with one tap.", roles: ["eboard"] },
  { target: "nav-automations", title: "Automations", body: "Reminders, the 14-day contact flag and the Monday digest run on their own once Slack and email are connected.", roles: ["eboard"] },
  { target: "search", title: "Press ⌘K", body: "Jump to any project, person or page from anywhere. It’s the fastest way around." },
  { target: "account", title: "You’re all set", body: "Your account lives here. During the preview you can also switch roles to see the Hub as an analyst, PM or e-board member." },
]

const keyFor = (id: string) => `ucc.tour.${id}`

export function HubTour() {
  const me = useMe()
  const path = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const mine = steps.filter((s) => !s.roles || s.roles.includes(me.role))
  const step = mine[i]

  // Auto-start once per person; replay via the `ucc:tour` event.
  useEffect(() => {
    const start = () => {
      setI(0)
      setOpen(true)
      if (path !== "/hub") router.push("/hub")
    }
    window.addEventListener("ucc:tour", start)
    let t: ReturnType<typeof setTimeout> | undefined
    if (!localStorage.getItem(keyFor(me.id)) && path === "/hub") t = setTimeout(start, 700)
    return () => {
      window.removeEventListener("ucc:tour", start)
      clearTimeout(t)
    }
  }, [me.id, path, router])

  const target = step?.target

  useEffect(() => {
    if (!open) return
    const measure = () => {
      const el = target ? [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].find((e) => e.offsetParent !== null) : undefined
      if (!el) return setRect(null)
      el.scrollIntoView({ block: "nearest", behavior: "instant" as ScrollBehavior })
      setRect(el.getBoundingClientRect())
    }
    const raf = requestAnimationFrame(measure)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
    }
  }, [open, target])

  const finish = () => {
    localStorage.setItem(keyFor(me.id), "1")
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish()
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, mine.length - 1))
      if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0))
    }
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  })

  if (!open || !step) return null
  const pad = 6
  const last = i === mine.length - 1

  // Tooltip placement: right of the target if there's room, else below, else centered.
  let style: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%,-50%)" }
  if (rect) {
    const w = 320
    if (rect.right + w + 24 < window.innerWidth) style = { left: rect.right + 16, top: Math.max(16, Math.min(rect.top - 8, window.innerHeight - 240)) }
    else style = { left: Math.max(16, Math.min(rect.left, window.innerWidth - w - 16)), top: Math.min(rect.bottom + 14, window.innerHeight - 240) }
  }

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal aria-label="Hub tour">
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-xl transition-all duration-300 ease-out"
          style={{
            left: rect.left - pad,
            top: rect.top - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(0,0,0,.45), 0 0 0 3px rgba(169,130,60,.9)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/45" />
      )}
      <div key={i} className="animate-in fade-in zoom-in-95 absolute w-[min(320px,calc(100vw-32px))] rounded-2xl bg-white p-5 shadow-2xl duration-300" style={style}>
        {i === 0 && <p className="mb-1 text-[12px] font-medium text-primary">{roleLabel[me.role]} tour</p>}
        <p className="text-[17px] font-semibold tracking-tight">{step.title}</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{step.body}</p>
        <div className="mt-5 flex items-center justify-between">
          <div className="flex gap-1">
            {mine.map((_, j) => (
              <span key={j} className={cn("h-1.5 rounded-full transition-all", j === i ? "w-4 bg-primary" : "w-1.5 bg-black/15")} />
            ))}
          </div>
          <div className="flex items-center gap-1">
            {!last && (
              <button onClick={finish} className="rounded-full px-3 py-1.5 text-[13px] text-muted-foreground hover:bg-secondary">
                Skip
              </button>
            )}
            <button onClick={() => (last ? finish() : setI(i + 1))} className="rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-primary-foreground">
              {last ? "Done" : i === 0 ? "Show me" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
