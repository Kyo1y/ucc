"use client"

import Link from "next/link"
import { useState } from "react"
import { CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import { statusLabel, type Status } from "@/lib/data"
import { checkinCoverage } from "@/lib/insights"
import { actions, useApp, useMe, useToday } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Empty, PageHeader, PrimaryButton, Section, StatusPill } from "./ui"

const choices: Status[] = ["on_track", "at_risk", "stalled"]

export function CheckInView() {
  const s = useApp()
  const me = useMe()
  const today = useToday()
  const mine = s.projects.filter((p) => (p.pmId === me.id || p.emId === me.id) && p.status !== "complete")
  const [picked, setPicked] = useState(mine[0]?.id ?? "")
  const projectId = mine.some((p) => p.id === picked) ? picked : (mine[0]?.id ?? "")
  const setProjectId = setPicked
  const project = s.projects.find((p) => p.id === projectId)
  const [status, setStatus] = useState<Status>(project?.status && choices.includes(project.status) ? project.status : "on_track")
  const [done, setDone] = useState("")
  const [next, setNext] = useState("")
  const [blocked, setBlocked] = useState("")
  const [contact, setContact] = useState(project?.lastClientContact ?? "")
  const [hours, setHours] = useState("")
  const [sent, setSent] = useState(false)
  const cov = checkinCoverage(s, today)

  if (sent)
    return (
      <div className="reveal mx-auto max-w-md pt-16 text-center">
        <CheckCircle2 className="mx-auto size-14 text-success" strokeWidth={1.5} />
        <h1 className="mt-6 text-[28px] font-semibold tracking-tight">Checked in</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">The tracker is updated and your G&amp;A coordinator has it for Sunday review.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/hub" className="rounded-full bg-foreground px-5 py-2.5 text-[14px] font-medium text-background">
            Back to Today
          </Link>
          {mine.length > 1 && (
            <button onClick={() => setSent(false)} className="rounded-full px-5 py-2.5 text-[14px] font-medium text-primary hover:bg-accent">
              Another project
            </button>
          )}
        </div>
      </div>
    )

  return (
    <>
      <PageHeader title="Weekly check-in" subtitle="Two minutes, every Sunday. It updates the tracker for you." />

      {!mine.length ? (
        <Empty>You don’t manage a project yet. Check-ins are for PMs and executive managers.</Empty>
      ) : (
        <form
          className="reveal mx-auto max-w-2xl space-y-8"
          onSubmit={(e) => {
            e.preventDefault()
            actions.submitCheckIn({ projectId, status, done, next, blocked, lastClientContact: contact, hours: Number(hours) || 0 })
            toast.success("Check-in submitted")
            setDone("")
            setNext("")
            setBlocked("")
            setHours("")
            setSent(true)
          }}
        >
          {mine.length > 1 && (
            <Q n={1} label="Which project?">
              <div className="flex flex-wrap gap-2">
                {mine.map((p) => (
                  <Chip
                    key={p.id}
                    on={p.id === projectId}
                    onClick={() => {
                      setProjectId(p.id)
                      setContact(p.lastClientContact ?? "")
                      if (choices.includes(p.status)) setStatus(p.status)
                    }}
                  >
                    {p.name}
                  </Chip>
                ))}
              </div>
            </Q>
          )}
          <Q n={mine.length > 1 ? 2 : 1} label="How’s it going?">
            <div className="flex flex-wrap gap-2">
              {choices.map((c) => (
                <Chip key={c} on={status === c} onClick={() => setStatus(c)}>
                  {statusLabel[c]}
                </Chip>
              ))}
            </div>
          </Q>
          <Q label="What got done this week?">
            <textarea required className="field h-24 py-3" value={done} onChange={(e) => setDone(e.target.value)} placeholder="Shipped the audit draft…" />
          </Q>
          <Q label="What’s next?">
            <textarea required className="field h-20 py-3" value={next} onChange={(e) => setNext(e.target.value)} placeholder="Review with the client on Thursday…" />
          </Q>
          <Q label="Anything blocking you?" hint="Leave blank if not. Blockers go straight to the e-board.">
            <input className="field" value={blocked} onChange={(e) => setBlocked(e.target.value)} placeholder="Waiting on data from the client" />
          </Q>
          <div className="grid gap-6 sm:grid-cols-2">
            <Q label="Last client contact">
              <input type="date" max={today} className="field" value={contact} onChange={(e) => setContact(e.target.value)} />
            </Q>
            <Q label="Team hours this week">
              <input type="number" min={0} step={0.5} className="field" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" />
            </Q>
          </div>
          <PrimaryButton className="h-12 w-full text-[15px]" disabled={!done || !next}>
            Submit check-in
          </PrimaryButton>
        </form>
      )}

      {me.role === "eboard" && (
        <Section title="This week’s coverage" className="mx-auto mt-16 max-w-2xl" aside={<span className="text-[13px] text-muted-foreground">{cov.done.length}/{cov.active.length} in</span>}>
          <ul className="surface divide-y divide-black/[0.05]">
            {cov.active.map((p) => {
              const pm = s.members.find((m) => m.id === p.pmId)
              const isIn = cov.done.includes(p)
              return (
                <li key={p.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={cn("size-2 rounded-full", isIn ? "bg-success" : "bg-black/15")} />
                  <span className="flex-1 text-[15px]">{p.name}</span>
                  <span className="text-[13px] text-muted-foreground">{pm?.name.split(" ")[0]}</span>
                  {isIn ? <StatusPill status={p.status} /> : <span className="text-[13px] text-muted-foreground">Waiting</span>}
                </li>
              )
            })}
          </ul>
        </Section>
      )}
    </>
  )
}

function Q({ n, label, hint, children }: { n?: number; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2.5 block text-[17px] font-semibold tracking-tight">
        {n && <span className="mr-2 font-mono text-[13px] text-gold">0{n}</span>}
        {label}
      </label>
      {hint && <p className="-mt-1.5 mb-2.5 text-[13px] text-muted-foreground">{hint}</p>}
      {children}
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-4 py-2 text-[14px] font-medium ring-1 transition",
        on ? "bg-foreground text-background ring-foreground" : "bg-white text-foreground ring-black/10 hover:ring-black/25",
      )}
    >
      {children}
    </button>
  )
}
