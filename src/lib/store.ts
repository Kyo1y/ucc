"use client"

// Small persistent client store.
//
// - Works fully offline (localStorage), so the prototype is usable today.
// - If the server has storage configured (/api/state answers with data),
//   the server copy becomes the source of truth and edits sync back, so the
//   whole club sees the same tracker.
// - Events that should reach people (check-ins, new requests, applications)
//   are posted to /api/notify, which fans out to Slack/email when configured.
//
// When Kairat's backend lands, swap the bodies of `actions` for API calls;
// components only use `useApp()` + `actions`, so nothing else changes.

import { useSyncExternalStore } from "react"
import {
  seed,
  SEED_TODAY,
  type ApplicantStage,
  type CheckIn,
  type LeadStage,
  type Project,
  type State,
  type Status,
  type TaskStatus,
} from "./data"

const KEY = "ucc.state.v2"
let state: State = seed
let loaded = false
let remote = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

function load() {
  if (loaded || typeof window === "undefined") return
  loaded = true
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as State
      if (parsed.v === seed.v) state = { ...seed, ...parsed }
    }
  } catch {}
  // Only the Hub syncs with the shared copy. Public pages never read it.
  if (location.pathname.startsWith("/hub")) pull()
}

export type SyncState = "local" | "synced" | "locked"
let sync: SyncState = "local"
export const passcodeHeader = () => ({ "x-ucc-passcode": localStorage.getItem("ucc.passcode") ?? "" })

function pull() {
  fetch("/api/state", { headers: passcodeHeader() })
    .then((r) => r.json())
    .then((data: { configured?: boolean; locked?: boolean; state?: State | null }) => {
      if (!data.configured) return
      if (data.locked) {
        sync = "locked"
        return emit()
      }
      remote = true
      sync = "synced"
      if (data.state && data.state.v === seed.v) state = { ...data.state, me: state.me }
      else save() // first run: seed the shared copy
      save(false)
      emit()
    })
    .catch(() => {})
}

/** Unlock shared sync with the team passcode. */
export function unlock(passcode: string) {
  localStorage.setItem("ucc.passcode", passcode)
  pull()
}
export const useSync = () => useSyncExternalStore(subscribe, () => sync, () => "local" as SyncState)

let pushTimer: ReturnType<typeof setTimeout> | undefined
function save(push = true) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {}
  if (push && remote) {
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => {
      fetch("/api/state", {
        method: "PUT",
        headers: { "content-type": "application/json", ...passcodeHeader() },
        body: JSON.stringify({ state: { ...state, me: undefined } }),
      }).catch(() => {})
    }, 600)
  }
}

function set(fn: (s: State) => State) {
  load()
  state = fn(state)
  save()
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Current state outside of render (event handlers, effects). */
export function getState(): State {
  load()
  return state
}

/** Whole (referentially stable) state. Derive in components with useMemo. */
export function useApp(): State {
  return useSyncExternalStore(
    subscribe,
    () => {
      load()
      return state
    },
    () => seed,
  )
}

// ---------- clock ----------
let todayCache = ""
function todayISO() {
  const d = new Date()
  const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  if (s !== todayCache) todayCache = s
  return todayCache
}
/** Real date in the browser, fixed seed date while prerendering. */
export function useToday() {
  return useSyncExternalStore(
    () => () => {},
    todayISO,
    () => SEED_TODAY,
  )
}

// ---------- notifications ----------
export type NotifyEvent =
  | { type: "checkin"; project: string; pm: string; status: Status; blocked: string }
  | { type: "digest"; text: string }

export function notify(event: NotifyEvent) {
  return fetch("/api/notify", {
    method: "POST",
    headers: { "content-type": "application/json", ...passcodeHeader() },
    body: JSON.stringify(event),
  })
    .then((r) => r.json() as Promise<{ delivered: string[]; preview?: string }>)
    .catch(() => ({ delivered: [] as string[] }))
}

/** Public intake → server (append-only) → Slack/email confirmations. */
function submit(kind: "lead" | "applicant" | "mentor", data: Record<string, unknown>) {
  return fetch("/api/submit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, data }) }).catch(() => {})
}

// ---------- actions ----------
const uid = () => Math.random().toString(36).slice(2, 9)
const code = (prefix: string) => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`
const nowDay = () => (typeof window === "undefined" ? SEED_TODAY : todayISO())
const log = (s: State, text: string): State => ({
  ...s,
  activity: [{ id: uid(), at: nowDay(), text }, ...s.activity].slice(0, 60),
})
const first = (s: State, id?: string) => s.members.find((m) => m.id === id)?.name.split(" ")[0] ?? "Someone"
const projName = (s: State, id: string) => s.projects.find((p) => p.id === id)?.name ?? "a project"
const mapProject = (s: State, id: string, fn: (p: Project) => Project) => ({
  ...s,
  projects: s.projects.map((p) => (p.id === id ? fn(p) : p)),
})

export const actions = {
  switchUser(id: string) {
    set((s) => ({ ...s, me: id }))
  },
  reset() {
    set(() => seed)
  },

  // tasks
  setTaskStatus(id: string, status: TaskStatus) {
    set((s) => {
      const t = s.tasks.find((x) => x.id === id)
      const next = { ...s, tasks: s.tasks.map((x) => (x.id === id ? { ...x, status } : x)) }
      return t && status === "done" ? log(next, `${first(s, s.me)} completed “${t.title}”`) : next
    })
  },
  addTask(t: { projectId: string; title: string; assigneeId: string; due: string }) {
    set((s) => log({ ...s, tasks: [{ ...t, id: uid(), status: "todo" }, ...s.tasks] }, `${first(s, s.me)} added “${t.title}”`))
  },
  removeTask(id: string) {
    set((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }))
  },

  // projects
  toggleMilestone(projectId: string, id: string) {
    set((s) => {
      const p = s.projects.find((x) => x.id === projectId)
      const m = p?.milestones.find((x) => x.id === id)
      const next = mapProject(s, projectId, (x) => ({
        ...x,
        milestones: x.milestones.map((ms) => (ms.id === id ? { ...ms, done: !ms.done } : ms)),
      }))
      return m && !m.done ? log(next, `Milestone reached on ${p!.name}: ${m.title}`) : next
    })
  },
  addMilestone(projectId: string, title: string, due: string) {
    set((s) =>
      mapProject(s, projectId, (p) => ({
        ...p,
        milestones: [...p.milestones, { id: uid(), title, due, done: false }].sort((a, b) => a.due.localeCompare(b.due)),
      })),
    )
  },
  toggleDeliverable(projectId: string, id: string) {
    set((s) =>
      mapProject(s, projectId, (p) => ({
        ...p,
        deliverables: p.deliverables.map((d) => (d.id === id ? { ...d, done: !d.done } : d)),
      })),
    )
  },
  updateProject(id: string, patch: Partial<Project>) {
    set((s) => mapProject(s, id, (p) => ({ ...p, ...patch })))
  },
  setStatus(id: string, status: Status) {
    set((s) => log(mapProject(s, id, (p) => ({ ...p, status })), `${projName(s, id)} is now ${status.replace("_", " ")}`))
  },
  logClientContact(id: string, date: string) {
    set((s) => log(mapProject(s, id, (p) => ({ ...p, lastClientContact: date })), `${first(s, s.me)} logged client contact on ${projName(s, id)}`))
  },
  addProject(p: Pick<Project, "name" | "client" | "sector" | "summary" | "pmId" | "due" | "nextMilestone" | "mentorNeed">) {
    const id = uid()
    set((s) =>
      log(
        {
          ...s,
          projects: [
            ...s.projects,
            {
              ...p,
              id,
              goals: [],
              status: "pipeline",
              emId: s.me,
              team: [],
              weeks: "10–12 weeks",
              teamSize: "~4",
              milestones: [],
              deliverables: [],
              public: false,
              skills: [],
            },
          ],
        },
        `New project: ${p.name}`,
      ),
    )
    return id
  },
  assign(projectId: string, memberId: string) {
    set((s) =>
      log(
        mapProject(s, projectId, (p) => (p.team.includes(memberId) ? p : { ...p, team: [...p.team, memberId] })),
        `${first(s, memberId)} joined ${projName(s, projectId)}`,
      ),
    )
  },
  unassign(projectId: string, memberId: string) {
    set((s) => mapProject(s, projectId, (p) => ({ ...p, team: p.team.filter((m) => m !== memberId) })))
  },
  matchMentor(projectId: string, mentorId: string) {
    set((s) =>
      log(
        {
          ...mapProject(s, projectId, (p) => ({ ...p, mentorId })),
          mentors: s.mentors.map((m) => (m.id === mentorId ? { ...m, projectId } : m.projectId === projectId ? { ...m, projectId: undefined } : m)),
        },
        `Mentor matched on ${projName(s, projectId)}`,
      ),
    )
  },
  logTouchpoint(mentorId: string) {
    set((s) => ({ ...s, mentors: s.mentors.map((m) => (m.id === mentorId ? { ...m, touchpoints: Math.min(3, m.touchpoints + 1) } : m)) }))
  },

  // weekly check-in: writes to the tracker row too
  submitCheckIn(c: Omit<CheckIn, "id" | "by" | "date">) {
    let event: NotifyEvent | undefined
    set((s) => {
      const p = s.projects.find((x) => x.id === c.projectId)
      event = { type: "checkin", project: p?.name ?? "", pm: first(s, s.me), status: c.status, blocked: c.blocked }
      const next = mapProject(
        { ...s, checkins: [{ ...c, id: uid(), by: s.me, date: nowDay() }, ...s.checkins] },
        c.projectId,
        (x) => ({ ...x, status: c.status, blocker: c.blocked || undefined, lastClientContact: c.lastClientContact || x.lastClientContact }),
      )
      return log(next, `${first(s, s.me)} checked in on ${p?.name}: ${c.status.replace("_", " ")}`)
    })
    if (event) notify(event)
  },

  // e-board
  setKpi(id: string, progress: number) {
    set((s) => ({ ...s, kpis: s.kpis.map((k) => (k.id === id ? { ...k, progress } : k)) }))
  },
  toggleAutomation(id: string) {
    set((s) => ({ ...s, automations: s.automations.map((a) => (a.id === id ? { ...a, on: !a.on } : a)) }))
  },

  // learning
  completeLesson(lessonId: string) {
    set((s) => {
      const done = new Set(s.progress[s.me] ?? [])
      if (done.has(lessonId)) done.delete(lessonId)
      else done.add(lessonId)
      return { ...s, progress: { ...s.progress, [s.me]: [...done] } }
    })
  },

  // outside world
  submitLead(l: { org: string; contact: string; email: string; type: string; need: string }) {
    const c = code("UCC")
    set((s) => log({ ...s, leads: [{ ...l, id: uid(), code: c, stage: "new", created: nowDay() }, ...s.leads] }, `New partner request: ${l.org}`))
    submit("lead", { ...l, code: c })
    return c
  },
  setLeadStage(id: string, stage: LeadStage) {
    set((s) => ({ ...s, leads: s.leads.map((l) => (l.id === id ? { ...l, stage } : l)) }))
  },
  submitApplication(a: { name: string; email: string; year: number; major: string; interests: string[]; why: string }) {
    const c = code("APP")
    set((s) => log({ ...s, applicants: [{ ...a, id: uid(), code: c, stage: "applied", created: nowDay() }, ...s.applicants] }, `New application: ${a.name}`))
    submit("applicant", { ...a, code: c })
    return c
  },
  setApplicantStage(id: string, stage: ApplicantStage) {
    set((s) => ({ ...s, applicants: s.applicants.map((a) => (a.id === id ? { ...a, stage } : a)) }))
  },
  submitMentor(m: { name: string; email: string; year: number; now: string; expertise: string }) {
    set((s) => log({ ...s, mentorSignups: [{ ...m, id: uid(), created: nowDay() }, ...s.mentorSignups] }, `New mentor signup: ${m.name}`))
    submit("mentor", m)
  },
}

export function useMe() {
  const s = useApp()
  return s.members.find((m) => m.id === s.me) ?? s.members[0]
}
