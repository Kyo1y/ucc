"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { Globe, Plus, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Avatar, Bar, Pill, Ring } from "@/components/brand"
import {
  contactAge,
  progressOf,
  relDay,
  roleLabel,
  STALE_DAYS,
  statusLabel,
  type Project,
  type State,
  type Status,
} from "@/lib/data"
import { flags } from "@/lib/insights"
import { actions, useApp, useMe, useToday } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Checkbox, Empty, GhostButton, PageHeader, PrimaryButton, Sheet, StatusPill, TaskRow } from "./ui"

type Filter = "all" | "mine" | "attention"

export function ProjectsView() {
  const s = useApp()
  const me = useMe()
  const today = useToday()
  const params = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const [filter, setFilter] = useState<Filter>(me.role === "eboard" ? "all" : "mine")
  const [creating, setCreating] = useState(false)
  const openId = params.get("p")
  const open = s.projects.find((p) => p.id === openId)
  const setOpen = (id?: string) => router.replace(id ? `${path}?p=${id}` : path, { scroll: false })

  const flagged = new Set(flags(s, today).map((f) => f.projectId))
  const list = s.projects.filter((p) =>
    filter === "mine" ? p.pmId === me.id || p.emId === me.id || p.team.includes(me.id) : filter === "attention" ? flagged.has(p.id) : true,
  )
  const groups: { title: string; items: Project[] }[] = [
    { title: "Active", items: list.filter((p) => !["pipeline", "complete"].includes(p.status)) },
    { title: "Pipeline", items: list.filter((p) => p.status === "pipeline") },
    { title: "Complete", items: list.filter((p) => p.status === "complete") },
  ].filter((g) => g.items.length)

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle="The master tracker. One row per project, always current."
        action={me.role === "eboard" ? <PrimaryButton onClick={() => setCreating(true)}><Plus className="size-4" /> New project</PrimaryButton> : undefined}
      />

      <div className="reveal mb-6 inline-flex rounded-full bg-secondary p-1 text-[13px]">
        {(["all", "mine", "attention"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn("rounded-full px-3.5 py-1.5 font-medium text-muted-foreground transition", filter === f && "bg-white text-foreground shadow-sm")}
          >
            {f === "all" ? "All" : f === "mine" ? "Mine" : `Needs attention · ${flagged.size}`}
          </button>
        ))}
      </div>

      {groups.length === 0 && <Empty>Nothing here.</Empty>}
      {groups.map((g) => (
        <section key={g.title} className="reveal mb-10">
          <h2 className="mb-3 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</h2>
          <ul className="surface divide-y divide-black/[0.05] overflow-hidden">
            {g.items.map((p) => (
              <ProjectRow key={p.id} p={p} s={s} today={today} onOpen={() => setOpen(p.id)} flagged={flagged.has(p.id)} />
            ))}
          </ul>
        </section>
      ))}

      <Sheet open={!!open} onClose={() => setOpen()} title={open?.name ?? "Project"}>
        {open && <ProjectDetail p={open} />}
      </Sheet>
      <Sheet open={creating} onClose={() => setCreating(false)} title="New project">
        <NewProject
          onDone={(id) => {
            setCreating(false)
            setOpen(id)
          }}
        />
      </Sheet>
    </>
  )
}

function ProjectRow({ p, s, today, onOpen, flagged }: { p: Project; s: State; today: string; onOpen: () => void; flagged: boolean }) {
  const pm = s.members.find((m) => m.id === p.pmId)
  const age = contactAge(p, today)
  return (
    <li>
      <button onClick={onOpen} className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-secondary/50">
        <div className="relative">
          <Ring value={progressOf(p)} size={38} />
          {flagged && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-destructive ring-2 ring-white" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{p.name}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {p.client} · Next: {p.nextMilestone}
          </p>
        </div>
        <div className="hidden w-28 text-right text-[13px] sm:block">
          <p className="text-muted-foreground">{relDay(p.due, today)}</p>
          {age !== undefined && (
            <p className={cn("text-[12px]", age >= STALE_DAYS && p.status !== "pipeline" ? "text-destructive" : "text-muted-foreground/70")}>
              Contact {age}d ago
            </p>
          )}
        </div>
        <div className="hidden w-24 justify-end md:flex">
          <StatusPill status={p.status} />
        </div>
        {pm ? <Avatar name={pm.name} size={28} /> : <span className="size-7 rounded-full border border-dashed border-black/20" />}
      </button>
    </li>
  )
}

const tabs = ["Overview", "Milestones", "Tasks", "Team", "Check-ins"] as const

function ProjectDetail({ p }: { p: Project }) {
  const s = useApp()
  const me = useMe()
  const today = useToday()
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview")
  const canEdit = me.role === "eboard" || p.pmId === me.id
  const age = contactAge(p, today)
  const pm = s.members.find((m) => m.id === p.pmId)
  const em = s.members.find((m) => m.id === p.emId)
  const mentor = s.mentors.find((m) => m.id === p.mentorId)

  return (
    <div>
      <p className="text-[13px] text-muted-foreground">
        {p.client} · {p.sector}
      </p>
      <h2 className="mt-1 pr-10 text-[28px] leading-tight font-semibold tracking-tight">{p.name}</h2>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {canEdit ? (
          <select
            value={p.status}
            onChange={(e) => actions.setStatus(p.id, e.target.value as Status)}
            className="rounded-full bg-secondary px-3 py-1 text-[13px] font-medium outline-none"
            aria-label="Status"
          >
            {Object.entries(statusLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        ) : (
          <StatusPill status={p.status} />
        )}
        {p.onCampus && <Pill tone="gold">Open to international students</Pill>}
        {p.public && (
          <Pill>
            <Globe className="size-3" /> On public site
          </Pill>
        )}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Metric label="Progress" value={`${progressOf(p)}%`}>
          <Bar value={progressOf(p)} className="mt-2" />
        </Metric>
        <Metric label="Due" value={relDay(p.due, today)} />
        <Metric label="Client contact" value={age === undefined ? "—" : `${age}d ago`} danger={age !== undefined && age >= STALE_DAYS && p.status !== "pipeline"} />
      </div>
      {canEdit && (
        <GhostButton
          className="mt-3 -ml-3"
          onClick={() => {
            actions.logClientContact(p.id, today)
            toast.success("Client contact logged for today")
          }}
        >
          Log client contact today
        </GhostButton>
      )}

      <div className="mt-6 flex gap-5 overflow-x-auto border-b border-black/[0.06] text-[14px]">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn("-mb-px shrink-0 border-b-2 border-transparent pb-2.5 text-muted-foreground transition", tab === t && "border-primary font-medium text-foreground")}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="pt-6">
        {tab === "Overview" && (
          <div className="space-y-7">
            <p className="text-[15px] leading-relaxed text-foreground/85">{p.summary}</p>
            {p.blocker && (
              <div className="rounded-xl bg-destructive/[0.06] px-4 py-3 text-[14px] text-destructive">
                <span className="font-medium">Blocker:</span> {p.blocker}
              </div>
            )}
            <Field label="Next milestone">{p.nextMilestone}</Field>
            {p.goals.length > 0 && (
              <Field label="Goals">
                <ul className="list-disc space-y-1 pl-5">
                  {p.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </Field>
            )}
            <Field label="Chain of command">
              <p className="text-muted-foreground">
                Analysts → {pm?.name ?? "PM (open)"} → {em?.name ?? "Executive Manager"} → Executive Director → Kenney Center advisor
              </p>
            </Field>
            <Field label="Deliverables">
              {p.deliverables.length ? (
                <ul className="space-y-2.5">
                  {p.deliverables.map((d) => (
                    <li key={d.id} className="flex items-center gap-3">
                      <Checkbox checked={d.done} label={d.title} onChange={() => canEdit && actions.toggleDeliverable(p.id, d.id)} />
                      <span className={cn(d.done && "text-muted-foreground line-through")}>{d.title}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Set in the SOW.</p>
              )}
            </Field>
            <Field label="Mentor">
              {mentor ? (
                <p>
                  {mentor.name} · <span className="text-muted-foreground">{mentor.now}</span>
                </p>
              ) : (
                <p className="text-muted-foreground">Needed: {p.mentorNeed}</p>
              )}
            </Field>
          </div>
        )}

        {tab === "Milestones" && <Milestones p={p} canEdit={canEdit} />}
        {tab === "Tasks" && <Tasks p={p} canEdit={canEdit || p.team.includes(me.id)} />}
        {tab === "Team" && <Team p={p} canEdit={me.role === "eboard"} />}
        {tab === "Check-ins" && <CheckIns p={p} />}
      </div>
    </div>
  )
}

function Metric({ label, value, children, danger }: { label: string; value: string; children?: React.ReactNode; danger?: boolean }) {
  return (
    <div className="rounded-xl bg-secondary/70 px-3.5 py-3">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-[17px] font-semibold tracking-tight", danger && "text-destructive")}>{value}</p>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-[15px]">
      <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      {children}
    </div>
  )
}

function Milestones({ p, canEdit }: { p: Project; canEdit: boolean }) {
  const today = useToday()
  const [title, setTitle] = useState("")
  const [due, setDue] = useState("")
  return (
    <div>
      <ol className="relative space-y-5 border-l border-black/10 pl-6">
        {p.milestones.map((m) => {
          const late = !m.done && m.due < today
          return (
            <li key={m.id} className="relative">
              <span
                className={cn(
                  "absolute top-1 -left-[31px] size-3.5 rounded-full ring-4 ring-background",
                  m.done ? "bg-primary" : late ? "bg-destructive" : "bg-black/15",
                )}
              />
              <button disabled={!canEdit} onClick={() => actions.toggleMilestone(p.id, m.id)} className="text-left disabled:cursor-default">
                <p className={cn("text-[15px]", m.done && "text-muted-foreground line-through")}>{m.title}</p>
                <p className={cn("text-[13px]", late ? "text-destructive" : "text-muted-foreground")}>{relDay(m.due, today)}</p>
              </button>
            </li>
          )
        })}
      </ol>
      {canEdit && (
        <form
          className="mt-8 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!title || !due) return
            actions.addMilestone(p.id, title, due)
            setTitle("")
            setDue("")
          }}
        >
          <input className="field flex-1" placeholder="Add a milestone" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="field w-40" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
          <button className="rounded-xl bg-foreground px-4 text-[14px] font-medium text-background disabled:opacity-30" disabled={!title || !due}>
            Add
          </button>
        </form>
      )}
    </div>
  )
}

function Tasks({ p, canEdit }: { p: Project; canEdit: boolean }) {
  const s = useApp()
  const me = useMe()
  const [title, setTitle] = useState("")
  const [who, setWho] = useState(me.id)
  const [due, setDue] = useState("")
  const tasks = s.tasks.filter((t) => t.projectId === p.id).sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || a.due.localeCompare(b.due))
  const people = [p.pmId, ...p.team].filter(Boolean).map((id) => s.members.find((m) => m.id === id)!).filter(Boolean)
  return (
    <div>
      {tasks.length ? (
        <ul className="surface -mx-1 divide-y divide-black/[0.05]">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} showProject={false} onDelete={canEdit ? () => actions.removeTask(t.id) : undefined} />
          ))}
        </ul>
      ) : (
        <Empty>No tasks yet.</Empty>
      )}
      {canEdit && (
        <form
          className="mt-6 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!title || !due) return
            actions.addTask({ projectId: p.id, title, assigneeId: who, due })
            setTitle("")
            toast.success("Task added")
          }}
        >
          <input className="field" placeholder="New task" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="field sm:w-36" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Assignee">
            {[me, ...people.filter((x) => x.id !== me.id)].map((m) => (
              <option key={m.id} value={m.id}>
                {m.name.split(" ")[0]}
              </option>
            ))}
          </select>
          <input className="field sm:w-40" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
          <button className="h-11 rounded-xl bg-foreground px-4 text-[14px] font-medium text-background disabled:opacity-30" disabled={!title || !due}>
            Add
          </button>
        </form>
      )}
    </div>
  )
}

function Team({ p, canEdit }: { p: Project; canEdit: boolean }) {
  const s = useApp()
  const pm = s.members.find((m) => m.id === p.pmId)
  const team = p.team.map((id) => s.members.find((m) => m.id === id)!).filter(Boolean)
  // Constitution: assign by skills, aspirations and team needs.
  const suggestions = useMemo(() => {
    const load = (id: string) => s.projects.filter((x) => x.team.includes(id) || x.pmId === id).length
    return s.members
      .filter((m) => m.role === "analyst" && !p.team.includes(m.id))
      .map((m) => ({ m, score: m.skills.filter((k) => p.skills.includes(k)).length * 2 - load(m.id) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
  }, [s, p])
  const need = `${p.mentorNeed} ${p.skills.join(" ")}`.toLowerCase()
  const fit = (x: (typeof s.mentors)[number]) =>
    [...x.expertise, x.industry].flatMap((e) => e.toLowerCase().split(/[\s/,&-]+/)).filter((w) => w.length > 3 && need.includes(w)).length
  const freeMentors = s.mentors.filter((m) => !m.projectId).sort((a, b) => fit(b) - fit(a))

  return (
    <div className="space-y-8">
      <ul className="space-y-3">
        {pm && <Person name={pm.name} sub={`Project Manager · ${pm.major}`} />}
        {team.map((m) => (
          <Person key={m.id} name={m.name} sub={`${roleLabel[m.role]} · ${m.skills.join(", ")}`}>
            {canEdit && (
              <button onClick={() => actions.unassign(p.id, m.id)} className="text-[13px] text-muted-foreground hover:text-destructive">
                Remove
              </button>
            )}
          </Person>
        ))}
        {!pm && !team.length && <Empty>No one assigned yet.</Empty>}
      </ul>

      {canEdit && suggestions.length > 0 && (
        <div>
          <p className="mb-3 flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">
            <Sparkles className="size-3.5 text-gold" /> Suggested by skills and workload
          </p>
          <ul className="space-y-3">
            {suggestions.map(({ m }) => (
              <Person key={m.id} name={m.name} sub={`${m.major} · ${m.skills.join(", ")}${m.international ? " · International" : ""}`}>
                <GhostButton onClick={() => actions.assign(p.id, m.id)}>Add</GhostButton>
              </Person>
            ))}
          </ul>
        </div>
      )}

      {canEdit && !p.mentorId && (
        <div>
          <p className="mb-3 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Match a mentor</p>
          <p className="mb-3 text-[14px] text-muted-foreground">Needed: {p.mentorNeed}</p>
          <ul className="space-y-3">
            {freeMentors.map((m) => (
              <Person key={m.id} name={m.name} sub={`’${String(m.year).slice(2)} · ${m.now}`}>
                <GhostButton onClick={() => actions.matchMentor(p.id, m.id)}>Match</GhostButton>
              </Person>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Person({ name, sub, children }: { name: string; sub: string; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <Avatar name={name} size={36} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{name}</p>
        <p className="truncate text-[13px] text-muted-foreground">{sub}</p>
      </div>
      {children}
    </li>
  )
}

function CheckIns({ p }: { p: Project }) {
  const s = useApp()
  const today = useToday()
  const list = s.checkins.filter((c) => c.projectId === p.id)
  if (!list.length) return <Empty>No check-ins yet. PMs submit one every Sunday.</Empty>
  return (
    <ul className="space-y-4">
      {list.map((c) => {
        const by = s.members.find((m) => m.id === c.by)
        return (
          <li key={c.id} className="surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] text-muted-foreground">
                {by?.name} · {relDay(c.date, today)}
              </span>
              <StatusPill status={c.status} />
            </div>
            <dl className="space-y-2 text-[14px]">
              <div>
                <dt className="inline font-medium">Done: </dt>
                <dd className="inline text-foreground/80">{c.done}</dd>
              </div>
              <div>
                <dt className="inline font-medium">Next: </dt>
                <dd className="inline text-foreground/80">{c.next}</dd>
              </div>
              {c.blocked && (
                <div>
                  <dt className="inline font-medium text-destructive">Blocked: </dt>
                  <dd className="inline text-foreground/80">{c.blocked}</dd>
                </div>
              )}
            </dl>
          </li>
        )
      })}
    </ul>
  )
}

function NewProject({ onDone }: { onDone: (id: string) => void }) {
  const s = useApp()
  const [f, setF] = useState({ name: "", client: "", sector: "Non-profit" as Project["sector"], summary: "", pmId: "", due: "", nextMilestone: "Scoping call", mentorNeed: "" })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        const id = actions.addProject({ ...f, pmId: f.pmId || undefined })
        toast.success(`${f.name} added to the pipeline`)
        onDone(id)
      }}
    >
      <h2 className="text-[28px] font-semibold tracking-tight">New project</h2>
      <p className="text-[15px] text-muted-foreground">Starts in the pipeline. Add milestones from the SOW once it’s signed.</p>
      <input required className="field" placeholder="Project name" value={f.name} onChange={set("name")} />
      <input required className="field" placeholder="Client" value={f.client} onChange={set("client")} />
      <div className="grid grid-cols-2 gap-3">
        <select className="field" value={f.sector} onChange={set("sector")} aria-label="Sector">
          {["Non-profit", "Small business", "Healthcare", "Environmental", "Internal"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select className="field" value={f.pmId} onChange={set("pmId")} aria-label="Project manager">
          <option value="">PM: unassigned</option>
          {s.members
            .filter((m) => m.role !== "analyst")
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
        </select>
      </div>
      <textarea className="field h-28 py-3" placeholder="What does the client need?" value={f.summary} onChange={set("summary")} />
      <input className="field" placeholder="Mentor profile needed" value={f.mentorNeed} onChange={set("mentorNeed")} />
      <label className="block text-[13px] text-muted-foreground">
        Target date
        <input required className="field mt-1" type="date" value={f.due} onChange={set("due")} />
      </label>
      <PrimaryButton className="w-full" disabled={!f.name || !f.client || !f.due}>
        Create project
      </PrimaryButton>
    </form>
  )
}
