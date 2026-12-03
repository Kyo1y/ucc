"use client"

import Link from "next/link"
import { useMemo, useSyncExternalStore } from "react"
import { ArrowRight, CircleAlert, CalendarDays } from "lucide-react"
import { fmtLong, modules, relDay } from "@/lib/data"
import { checkinCoverage, dueThisWeek, flags, pulse } from "@/lib/insights"
import { useApp, useMe, useToday } from "@/lib/store"
import { Empty, PageHeader, Section, Stat, TaskRow } from "./ui"
import { cn } from "@/lib/utils"

const greet = () => {
  const h = new Date().getHours()
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}
const useGreeting = () => useSyncExternalStore(() => () => {}, greet, () => "Hello")

export function TodayView() {
  const s = useApp()
  const me = useMe()
  const today = useToday()
  const greeting = useGreeting()

  const mine = useMemo(
    () => s.tasks.filter((t) => t.assigneeId === me.id && t.status !== "done").sort((a, b) => a.due.localeCompare(b.due)),
    [s.tasks, me.id],
  )
  const myProjects = s.projects.filter((p) => p.pmId === me.id || p.emId === me.id || p.team.includes(me.id))
  const allFlags = flags(s, today)
  const visibleFlags = me.role === "eboard" ? allFlags : allFlags.filter((f) => myProjects.some((p) => p.id === f.projectId))
  const byProject = s.projects
    .map((p) => ({ p, items: visibleFlags.filter((f) => f.projectId === p.id) }))
    .filter((x) => x.items.length)
    .sort((a, b) => Number(b.items[0].level === "red") - Number(a.items[0].level === "red"))
  const cov = checkinCoverage(s, today)
  const myMissing = cov.missing.filter((p) => p.pmId === me.id)
  const pl = pulse(s, today)
  const { ms, ev } = dueThisWeek(s, today)
  const learned = (s.progress[me.id] ?? []).length
  const totalLessons = modules.filter((m) => m.for === "all" || m.for === me.role).reduce((a, m) => a + m.lessons.length, 0)

  return (
    <>
      <PageHeader title={`${greeting}, ${me.name.split(" ")[0]}`} subtitle={fmtLong(today)} />

      {/* The one thing to do */}
      {myMissing.length > 0 && (
        <Link
          href="/hub/check-in"
          className="reveal group mb-10 flex items-center justify-between gap-4 rounded-2xl bg-primary px-6 py-5 text-primary-foreground shadow-[0_12px_40px_-12px_rgba(125,27,50,0.6)] transition hover:bg-primary/95"
        >
          <div>
            <p className="text-[17px] font-semibold">Your weekly check-in is due</p>
            <p className="text-[14px] text-white/75">
              {myMissing.map((p) => p.name).join(", ")} · takes about two minutes
            </p>
          </div>
          <ArrowRight className="size-5 transition group-hover:translate-x-1" />
        </Link>
      )}

      {me.role === "eboard" && (
        <div className="reveal mb-12 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="On track" value={`${pl.onTrack}/${pl.live}`} sub="live projects" />
          <Stat label="Check-ins" value={pl.checkins} sub="this week" />
          <Stat label="Mentors" value={pl.mentors} sub="projects matched" />
          <Stat label="Open leads" value={pl.openLeads} sub="in the pipeline" />
        </div>
      )}

      {visibleFlags.length > 0 && (
        <Section title="Needs attention" aside={<Link href="/hub/projects" className="text-[13px] text-primary">Tracker</Link>}>
          <ul className="surface divide-y divide-black/[0.05]">
            {byProject.slice(0, 6).map(({ p, items }) => (
              <li key={p.id}>
                <Link href={`/hub/projects?p=${p.id}`} className="flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-secondary/50">
                  <CircleAlert className={cn("size-4 shrink-0", items[0].level === "red" ? "text-destructive" : "text-warning")} />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{p.name}</span>
                  <span className="truncate text-[13px] text-muted-foreground">
                    {items[0].text}
                    {items.length > 1 && <span className="ml-1.5 text-muted-foreground/60">+{items.length - 1}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="grid gap-x-10 lg:grid-cols-[1.4fr_1fr]">
        <div data-tour="tasks">
        <Section title="Your tasks" aside={<span className="text-[13px] text-muted-foreground">{mine.length} open</span>}>
          {mine.length ? (
            <ul className="surface divide-y divide-black/[0.05]">
              {mine.slice(0, 8).map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </ul>
          ) : (
            <Empty>You’re all caught up.</Empty>
          )}
        </Section>
        </div>

        <Section title="Coming up">
          <ul className="surface divide-y divide-black/[0.05]">
            {ms.slice(0, 4).map((m) => (
              <li key={m.id} className="px-5 py-3.5">
                <p className="text-[15px]">{m.title}</p>
                <p className="text-[13px] text-muted-foreground">
                  {m.project} · {relDay(m.due, today)}
                </p>
              </li>
            ))}
            {ev.slice(0, 4).map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-3.5">
                <CalendarDays className="size-4 text-gold" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px]">{e.title}</p>
                  <p className="text-[13px] text-muted-foreground">{relDay(e.date, today)}</p>
                </div>
              </li>
            ))}
            {!ms.length && !ev.length && <li className="px-5 py-6 text-center text-[14px] text-muted-foreground">A quiet week.</li>}
          </ul>
        </Section>
      </div>

      <div className="grid gap-x-10 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Recent activity">
          <ul className="space-y-3">
            {s.activity.slice(0, 6).map((a) => (
              <li key={a.id} className="flex gap-3 text-[14px]">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/40" />
                <span className="flex-1 text-foreground/80">{a.text}</span>
                <span className="shrink-0 text-[12px] text-muted-foreground">{relDay(a.at, today)}</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Learning">
          <Link href="/hub/learn" className="surface block p-5 transition hover:shadow-md">
            <p className="text-[15px] font-medium">
              {learned}/{totalLessons} lessons complete
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${totalLessons ? (learned / totalLessons) * 100 : 0}%` }} />
            </div>
            <p className="mt-3 text-[13px] text-primary">Continue →</p>
          </Link>
        </Section>
      </div>
    </>
  )
}
