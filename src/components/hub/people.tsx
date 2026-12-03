"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Search } from "lucide-react"
import { Avatar, Bar, Pill } from "@/components/brand"
import { relDay, roleLabel, type Role } from "@/lib/data"
import { actions, useApp, useMe, useToday } from "@/lib/store"
import { cn } from "@/lib/utils"
import { PageHeader, Sheet, StatusPill } from "./ui"

type Tab = "members" | "scoreboard" | "mentors"

export function PeopleView() {
  const s = useApp()
  const me = useMe()
  const today = useToday()
  const params = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const [tab, setTab] = useState<Tab>("members")
  const [q, setQ] = useState("")
  const [role, setRole] = useState<Role | "all">("all")
  const open = s.members.find((m) => m.id === params.get("m"))
  const setOpen = (id?: string) => router.replace(id ? `${path}?m=${id}` : path, { scroll: false })

  const term = q.toLowerCase()
  const members = s.members
    .filter((m) => role === "all" || m.role === role)
    .filter((m) => !term || [m.name, m.major, m.title ?? "", ...m.skills].join(" ").toLowerCase().includes(term))
  const projectsOf = (id: string) => s.projects.filter((p) => p.pmId === id || p.emId === id || p.team.includes(id))

  return (
    <>
      <PageHeader title="People" subtitle={`${s.members.length} members · ${s.mentors.length} alumni mentors`} />

      <div className="reveal mb-8 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-secondary p-1 text-[13px]">
          {(["members", "scoreboard", "mentors"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn("rounded-full px-3.5 py-1.5 font-medium text-muted-foreground transition", tab === t && "bg-white text-foreground shadow-sm")}
            >
              {t === "members" ? "Members" : t === "scoreboard" ? "E-board scoreboard" : "Mentors"}
            </button>
          ))}
        </div>
      </div>

      {tab === "members" && (
        <>
          <div className="reveal mb-5 flex flex-wrap gap-3">
            <label className="relative flex-1">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input className="field pl-10" placeholder="Search by name, major, or skill" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <select className="field w-auto" value={role} onChange={(e) => setRole(e.target.value as Role | "all")} aria-label="Role">
              <option value="all">Everyone</option>
              <option value="eboard">E-Board</option>
              <option value="pm">Project managers</option>
              <option value="analyst">Analysts</option>
            </select>
          </div>
          <ul className="reveal grid gap-3 sm:grid-cols-2">
            {members.map((m) => {
              const n = projectsOf(m.id).length
              return (
                <li key={m.id}>
                  <button onClick={() => setOpen(m.id)} className="surface flex w-full items-center gap-3.5 p-4 text-left transition hover:shadow-md">
                    <Avatar name={m.name} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{m.name}</p>
                      <p className="truncate text-[13px] text-muted-foreground">{m.title ?? roleLabel[m.role]} · ’{String(m.year).slice(2)} {m.major}</p>
                    </div>
                    <span className={cn("text-[12px] tabular-nums", n === 0 ? "text-gold" : "text-muted-foreground")}>{n === 0 ? "Available" : `${n} project${n > 1 ? "s" : ""}`}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {tab === "scoreboard" && (
        <ul className="reveal surface divide-y divide-black/[0.05]">
          {s.kpis.map((k) => {
            const m = s.members.find((x) => x.id === k.memberId)!
            const editable = me.id === k.memberId || me.title === "Executive Director"
            return (
              <li key={k.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1.2fr_1.4fr_1fr] sm:items-center">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} size={32} />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{m.name}</p>
                    <p className="truncate text-[13px] text-muted-foreground">{m.title}</p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-[14px]">{k.kpi}</p>
                  <p className="truncate text-[13px] text-muted-foreground">{k.owns}</p>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                    <span>{k.progress}%</span>
                    <span>{relDay(k.due, today)}</span>
                  </div>
                  {editable ? (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={k.progress}
                      onChange={(e) => actions.setKpi(k.id, Number(e.target.value))}
                      className="mt-1 w-full accent-[var(--primary)]"
                      aria-label={`Progress on ${k.kpi}`}
                    />
                  ) : (
                    <Bar value={k.progress} className="mt-2" />
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {tab === "mentors" && (
        <ul className="reveal grid gap-3 sm:grid-cols-2">
          {s.mentors.map((m) => {
            const p = s.projects.find((x) => x.id === m.projectId)
            return (
              <li key={m.id} className="surface p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium">
                      {m.name} <span className="font-normal text-muted-foreground">’{String(m.year).slice(2)}</span>
                    </p>
                    <p className="truncate text-[13px] text-muted-foreground">{m.now}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.expertise.map((x) => (
                    <Pill key={x}>{x}</Pill>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-black/[0.05] pt-3 text-[13px]">
                  <span className={p ? "" : "text-gold"}>{p ? p.name : "Available to match"}</span>
                  {p && (
                    <button onClick={() => actions.logTouchpoint(m.id)} className="flex items-center gap-1.5 text-muted-foreground" title="Log a touchpoint (3 per term)">
                      {[0, 1, 2].map((i) => (
                        <span key={i} className={cn("size-2 rounded-full", i < m.touchpoints ? "bg-primary" : "bg-black/10")} />
                      ))}
                      <span className="ml-1">{m.touchpoints}/3</span>
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet open={!!open} onClose={() => setOpen()} title={open?.name ?? "Member"}>
        {open && (
          <div>
            <Avatar name={open.name} size={72} />
            <h2 className="mt-4 text-[28px] font-semibold tracking-tight">{open.name}</h2>
            <p className="text-[15px] text-muted-foreground">
              {open.title ?? roleLabel[open.role]} · Class of {open.year} · {open.major}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {open.skills.map((x) => (
                <Pill key={x}>{x}</Pill>
              ))}
              {open.international && <Pill tone="gold">International</Pill>}
            </div>
            <h3 className="mt-8 mb-3 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Projects</h3>
            <ul className="space-y-2">
              {projectsOf(open.id).map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-xl bg-secondary/70 px-4 py-3">
                  <span className="text-[15px]">{p.name}</span>
                  <StatusPill status={p.status} />
                </li>
              ))}
              {!projectsOf(open.id).length && <li className="text-[14px] text-muted-foreground">Not on a project. Available for assignment.</li>}
            </ul>
            <h3 className="mt-8 mb-3 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Open tasks</h3>
            <ul className="space-y-1.5 text-[14px]">
              {s.tasks
                .filter((t) => t.assigneeId === open.id && t.status !== "done")
                .map((t) => (
                  <li key={t.id} className="flex justify-between gap-3">
                    <span>{t.title}</span>
                    <span className="shrink-0 text-muted-foreground">{relDay(t.due, today)}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </Sheet>
    </>
  )
}
