// Pure functions that turn state into the things people need to act on.
// Shared by the Today page, the tracker, and the Monday digest email.

import { addDays, contactAge, daysBetween, STALE_DAYS, type State } from "./data"

export type Flag = { projectId: string; level: "red" | "amber"; text: string }

export function flags(s: State, today: string): Flag[] {
  const out: Flag[] = []
  for (const p of s.projects) {
    if (p.status === "complete") continue
    const age = contactAge(p, today)
    if (p.status !== "pipeline" && age !== undefined && age >= STALE_DAYS)
      out.push({ projectId: p.id, level: "red", text: `No client contact in ${age} days` })
    if (p.status === "stalled") out.push({ projectId: p.id, level: "red", text: p.blocker ?? "Stalled" })
    if (p.status === "unstaffed") out.push({ projectId: p.id, level: "red", text: "Needs a team" })
    if (p.status === "at_risk") out.push({ projectId: p.id, level: "amber", text: p.blocker ?? "At risk" })
    const late = p.milestones.filter((m) => !m.done && m.due < today)
    if (late.length) out.push({ projectId: p.id, level: "amber", text: `${late.length} milestone${late.length > 1 ? "s" : ""} past due` })
    if (!p.mentorId && p.status !== "pipeline") out.push({ projectId: p.id, level: "amber", text: "No mentor matched" })
  }
  // one line per project, worst first
  const seen = new Set<string>()
  return out
    .sort((a, b) => (a.level === b.level ? 0 : a.level === "red" ? -1 : 1))
    .filter((f) => (seen.has(f.projectId + f.text) ? false : (seen.add(f.projectId + f.text), true)))
}

/** Week starts Sunday, matching the Sunday check-in. */
export function weekStart(today: string) {
  const dow = new Date(today + "T12:00:00Z").getUTCDay()
  return addDays(today, -dow)
}

export function checkinCoverage(s: State, today: string) {
  const since = weekStart(today)
  const active = s.projects.filter((p) => p.pmId && p.status !== "complete" && p.status !== "pipeline")
  const done = active.filter((p) => s.checkins.some((c) => c.projectId === p.id && c.date >= since))
  return { active, done, missing: active.filter((p) => !done.includes(p)) }
}

export function pulse(s: State, today: string) {
  const live = s.projects.filter((p) => p.status !== "complete" && p.status !== "pipeline")
  const cov = checkinCoverage(s, today)
  return {
    live: live.length,
    onTrack: live.filter((p) => p.status === "on_track").length,
    checkins: `${cov.done.length}/${cov.active.length}`,
    mentors: `${s.projects.filter((p) => p.mentorId).length}/${s.projects.length}`,
    openLeads: s.leads.filter((l) => l.stage !== "matched" && l.stage !== "passed").length,
    hours: s.checkins.reduce((a, c) => a + c.hours, 0),
  }
}

export function dueThisWeek(s: State, today: string) {
  const end = addDays(today, 7)
  const ms = s.projects.flatMap((p) =>
    p.milestones.filter((m) => !m.done && m.due >= today && m.due <= end).map((m) => ({ ...m, project: p.name, projectId: p.id })),
  )
  const ev = s.events.filter((e) => e.date >= today && e.date <= addDays(today, 14))
  return { ms: ms.sort((a, b) => a.due.localeCompare(b.due)), ev }
}

export function digestText(s: State, today: string) {
  const p = pulse(s, today)
  const f = flags(s, today)
  const { ms } = dueThisWeek(s, today)
  const name = (id: string) => s.projects.find((x) => x.id === id)?.name ?? id
  return [
    `UCC Monday digest — week of ${today}`,
    ``,
    `${p.onTrack}/${p.live} live projects on track · check-ins ${p.checkins} · mentors ${p.mentors} · ${p.openLeads} open leads`,
    ``,
    `Needs attention`,
    ...(f.length ? f.slice(0, 8).map((x) => `• ${name(x.projectId)}: ${x.text}`) : ["• Nothing flagged"]),
    ``,
    `Due this week`,
    ...(ms.length ? ms.map((m) => `• ${m.project}: ${m.title} (${m.due})`) : ["• No milestones due"]),
  ].join("\n")
}

export { daysBetween }
