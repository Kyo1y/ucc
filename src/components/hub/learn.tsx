"use client"

import { useState } from "react"
import { ChevronDown, FileText, PlayCircle, Scale, Palette } from "lucide-react"
import { Ring } from "@/components/brand"
import { modules, resources, roleLabel, type Module } from "@/lib/data"
import { actions, useApp, useMe } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Checkbox, PageHeader, Section, Sheet } from "./ui"

const kindIcon = { Template: FileText, Policy: Scale, Design: Palette, Video: PlayCircle } as const

export function LearnView() {
  const s = useApp()
  const me = useMe()
  const done = new Set(s.progress[me.id] ?? [])
  const mine = modules.filter((m) => m.for === "all" || m.for === me.role)
  const others = modules.filter((m) => !mine.includes(m))
  const [open, setOpen] = useState<Module | null>(null)
  const pct = (m: Module) => Math.round((m.lessons.filter((l) => done.has(l.id)).length / m.lessons.length) * 100)

  return (
    <>
      <PageHeader title="Learn" subtitle="Short lessons on how UCC works. Progress is tracked for you." />

      <Section title={`For you · ${roleLabel[me.role]}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          {mine.map((m) => (
            <ModuleCard key={m.id} m={m} pct={pct(m)} onOpen={() => setOpen(m)} />
          ))}
        </div>
      </Section>

      {others.length > 0 && (
        <Section title="Explore other tracks">
          <div className="grid gap-4 sm:grid-cols-2">
            {others.map((m) => (
              <ModuleCard key={m.id} m={m} pct={pct(m)} onOpen={() => setOpen(m)} muted />
            ))}
          </div>
        </Section>
      )}

      <Section title="Resources">
        <ul className="surface divide-y divide-black/[0.05]">
          {resources.map((r) => {
            const Icon = kindIcon[r.kind as keyof typeof kindIcon] ?? FileText
            return (
              <li key={r.title} className="flex items-center gap-4 px-5 py-4">
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-primary">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{r.title}</p>
                  <p className="truncate text-[13px] text-muted-foreground">{r.note}</p>
                </div>
                <span className="text-[12px] text-muted-foreground">{r.kind}</span>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-[13px] text-muted-foreground">Files live in the UCC shared drive. Links connect once the Drive integration is configured.</p>
      </Section>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.title ?? "Module"}>
        {open && <ModuleDetail m={open} done={done} />}
      </Sheet>
    </>
  )
}

function ModuleCard({ m, pct, onOpen, muted }: { m: Module; pct: number; onOpen: () => void; muted?: boolean }) {
  const minutes = m.lessons.reduce((a, l) => a + l.minutes, 0)
  return (
    <button onClick={onOpen} className={cn("surface flex items-start gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg", muted && "opacity-80")}>
      <div className="relative shrink-0">
        <Ring value={pct} size={48} stroke={4} />
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums">{pct}%</span>
      </div>
      <div className="min-w-0">
        <p className="text-[17px] font-semibold tracking-tight">{m.title}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{m.blurb}</p>
        <p className="mt-3 text-[12px] text-muted-foreground">
          {m.lessons.length} lessons · {minutes} min
        </p>
      </div>
    </button>
  )
}

function ModuleDetail({ m, done }: { m: Module; done: Set<string> }) {
  const [expanded, setExpanded] = useState<string | null>(m.lessons.find((l) => !done.has(l.id))?.id ?? null)
  return (
    <div>
      <p className="text-[13px] text-muted-foreground">{m.for === "all" ? "Everyone" : roleLabel[m.for]}</p>
      <h2 className="mt-1 text-[28px] font-semibold tracking-tight">{m.title}</h2>
      <p className="mt-2 text-[15px] text-muted-foreground">{m.blurb}</p>
      <ol className="mt-8 space-y-2">
        {m.lessons.map((l, i) => {
          const isOpen = expanded === l.id
          const isDone = done.has(l.id)
          return (
            <li key={l.id} className="overflow-hidden rounded-2xl bg-secondary/60">
              <div className="flex items-center gap-3 px-4 py-3.5">
                <Checkbox checked={isDone} label={`Mark ${l.title} complete`} onChange={() => actions.completeLesson(l.id)} />
                <button className="flex flex-1 items-center gap-3 text-left" onClick={() => setExpanded(isOpen ? null : l.id)} aria-expanded={isOpen}>
                  <span className="flex-1 text-[15px] font-medium">
                    <span className="mr-2 font-mono text-[12px] text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                    {l.title}
                  </span>
                  <span className="text-[12px] text-muted-foreground">{l.minutes} min</span>
                  <ChevronDown className={cn("size-4 text-muted-foreground transition", isOpen && "rotate-180")} />
                </button>
              </div>
              {isOpen && (
                <div className="animate-in fade-in px-4 pb-4 pl-12">
                  <p className="text-[15px] leading-relaxed text-foreground/85">{l.body}</p>
                  {!isDone && (
                    <button
                      onClick={() => {
                        actions.completeLesson(l.id)
                        setExpanded(m.lessons[i + 1]?.id ?? null)
                      }}
                      className="mt-4 rounded-full bg-foreground px-4 py-2 text-[13px] font-medium text-background"
                    >
                      Mark complete
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
