"use client"

import { useState } from "react"
import { ArrowRight, Mail } from "lucide-react"
import { toast } from "sonner"
import { Avatar } from "@/components/brand"
import {
  applicantStageLabel,
  applicantStages,
  leadStageLabel,
  leadStages,
  relDay,
  type ApplicantStage,
  type LeadStage,
} from "@/lib/data"
import { actions, useApp, useMe, useToday } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Empty, PageHeader } from "./ui"

type Tab = "partners" | "applicants" | "mentors"

export function PipelineView() {
  const s = useApp()
  const me = useMe()
  const [tab, setTab] = useState<Tab>("partners")
  if (me.role !== "eboard") return <Empty>The pipeline is visible to the e-board.</Empty>

  const counts = {
    partners: s.leads.filter((l) => l.stage !== "matched" && l.stage !== "passed").length,
    applicants: s.applicants.filter((a) => a.stage !== "joined" && a.stage !== "declined").length,
    mentors: s.mentorSignups.length,
  }

  return (
    <>
      <PageHeader title="Pipeline" subtitle="Everyone who wants in: partners, students, and alumni." />
      <div className="reveal mb-8 inline-flex rounded-full bg-secondary p-1 text-[13px]">
        {(["partners", "applicants", "mentors"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn("rounded-full px-3.5 py-1.5 font-medium text-muted-foreground capitalize transition", tab === t && "bg-white text-foreground shadow-sm")}
          >
            {t} <span className="ml-1 text-muted-foreground/70 tabular-nums">{counts[t]}</span>
          </button>
        ))}
      </div>
      {tab === "partners" && <Partners />}
      {tab === "applicants" && <Applicants />}
      {tab === "mentors" && <Mentors />}
    </>
  )
}

function Board<T extends { id: string }, S extends string>({
  stages,
  label,
  items,
  stageOf,
  render,
  advance,
  close,
}: {
  stages: S[]
  label: Record<S, string>
  items: T[]
  stageOf: (t: T) => S
  render: (t: T) => React.ReactNode
  advance: (t: T, to: S) => void
  close?: (t: T) => void
}) {
  return (
    <div className="reveal -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:px-0">
      {stages.map((st, i) => {
        const col = items.filter((t) => stageOf(t) === st)
        const next = stages[i + 1]
        return (
          <div key={st} className="w-72 shrink-0 snap-start">
            <p className="mb-3 flex items-center justify-between px-1 text-[13px] font-semibold">
              {label[st]} <span className="font-normal text-muted-foreground tabular-nums">{col.length}</span>
            </p>
            <div className="min-h-24 space-y-3 rounded-2xl bg-secondary/60 p-2">
              {col.map((t) => (
                <div key={t.id} className="rounded-xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04]">
                  {render(t)}
                  <div className="mt-3 flex items-center justify-between">
                    {next ? (
                      <button
                        onClick={() => {
                          advance(t, next)
                          toast(`Moved to ${label[next]}`)
                        }}
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-primary"
                      >
                        {label[next]} <ArrowRight className="size-3.5" />
                      </button>
                    ) : (
                      <span />
                    )}
                    {close && (
                      <button
                        onClick={() => {
                          close(t)
                          toast("Closed")
                        }}
                        className="text-[12px] text-muted-foreground hover:text-destructive"
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Partners() {
  const s = useApp()
  const today = useToday()
  return (
    <Board<(typeof s.leads)[number], LeadStage>
      stages={leadStages}
      label={leadStageLabel}
      items={s.leads}
      stageOf={(l) => l.stage}
      advance={(l, to) => actions.setLeadStage(l.id, to)}
      close={(l) => actions.setLeadStage(l.id, "passed")}
      render={(l) => (
        <>
          <div className="flex items-start justify-between gap-2">
            <p className="text-[15px] font-medium">{l.org}</p>
            <span className="font-mono text-[11px] text-muted-foreground">{l.code}</span>
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">{l.type} · {relDay(l.created, today)}</p>
          <p className="mt-2 line-clamp-3 text-[14px] text-foreground/80">{l.need}</p>
          {l.email && (
            <a href={`mailto:${l.email}`} className="mt-2 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
              <Mail className="size-3.5" /> {l.contact}
            </a>
          )}
        </>
      )}
    />
  )
}

function Applicants() {
  const s = useApp()
  const today = useToday()
  if (!s.applicants.length) return <Empty>No applications yet. Share the Join page to start recruiting.</Empty>
  return (
    <Board<(typeof s.applicants)[number], ApplicantStage>
      stages={applicantStages}
      label={applicantStageLabel}
      items={s.applicants}
      stageOf={(a) => a.stage}
      advance={(a, to) => actions.setApplicantStage(a.id, to)}
      close={(a) => actions.setApplicantStage(a.id, "declined")}
      render={(a) => (
        <>
          <div className="flex items-center gap-2.5">
            <Avatar name={a.name} size={28} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium">{a.name}</p>
              <p className="text-[12px] text-muted-foreground">
                ’{String(a.year).slice(2)} · {a.major} · {relDay(a.created, today)}
              </p>
            </div>
          </div>
          {a.interests.length > 0 && <p className="mt-2 text-[13px] text-muted-foreground">{a.interests.join(" · ")}</p>}
          <p className="mt-2 line-clamp-3 text-[14px] text-foreground/80">{a.why}</p>
        </>
      )}
    />
  )
}

function Mentors() {
  const s = useApp()
  const today = useToday()
  if (!s.mentorSignups.length) return <Empty>No new alumni signups yet. They come from the People page on the public site.</Empty>
  return (
    <ul className="surface reveal divide-y divide-black/[0.05]">
      {s.mentorSignups.map((m) => (
        <li key={m.id} className="flex items-center gap-3.5 px-5 py-4">
          <Avatar name={m.name} size={36} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium">
              {m.name} <span className="font-normal text-muted-foreground">’{String(m.year).slice(2)}</span>
            </p>
            <p className="truncate text-[13px] text-muted-foreground">
              {m.now} · {m.expertise}
            </p>
          </div>
          <span className="text-[13px] text-muted-foreground">{relDay(m.created, today)}</span>
        </li>
      ))}
    </ul>
  )
}
