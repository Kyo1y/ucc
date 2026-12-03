// Domain model + seed data for the UCC platform.
//
// The structure mirrors how UCC already runs (Constitution, SOW template,
// Master Project Tracker, Winter 2027 Game Plan). Project names and public
// descriptions are real; people are placeholders because this repo is public.
// Real rosters, client contacts and notes belong in storage, never in git.

// ---------- people ----------
export type Role = "analyst" | "pm" | "eboard"
export const roleLabel: Record<Role, string> = { analyst: "Analyst", pm: "Project Manager", eboard: "E-Board" }

export type Member = {
  id: string
  name: string
  role: Role
  title?: string // e-board office
  year: number
  major: string
  skills: string[]
  international?: boolean
}

export type Mentor = {
  id: string
  name: string
  year: number
  now: string
  industry: string
  expertise: string[]
  projectId?: string // matched project
  touchpoints: number // of 3 per term
}

// ---------- projects ----------
export type Status = "on_track" | "at_risk" | "stalled" | "unstaffed" | "pipeline" | "complete"
export const statusLabel: Record<Status, string> = {
  on_track: "On track",
  at_risk: "At risk",
  stalled: "Stalled",
  unstaffed: "Unstaffed",
  pipeline: "Pipeline",
  complete: "Complete",
}
export const statusTone: Record<Status, "success" | "warning" | "danger" | "neutral" | "accent"> = {
  on_track: "success",
  at_risk: "warning",
  stalled: "danger",
  unstaffed: "danger",
  pipeline: "neutral",
  complete: "accent",
}

export type Milestone = { id: string; title: string; due: string; done: boolean }
export type Deliverable = { id: string; title: string; done: boolean }

export type Project = {
  id: string
  name: string
  client: string
  sector: "Non-profit" | "Healthcare" | "Environmental" | "Internal" | "Small business"
  summary: string // public, recruiting-safe description
  goals: string[]
  status: Status
  emId?: string // executive manager
  pmId?: string
  team: string[]
  weeks: string // expected length
  teamSize: string
  onCampus?: boolean // open to international students
  nextMilestone: string
  due: string
  blocker?: string
  lastClientContact?: string
  mentorNeed: string
  mentorId?: string
  milestones: Milestone[]
  deliverables: Deliverable[]
  public: boolean
  impact?: string
  skills: string[]
}

export type TaskStatus = "todo" | "doing" | "done"
export type Task = { id: string; projectId: string; title: string; assigneeId: string; due: string; status: TaskStatus }

/** The 2-minute weekly PM check-in from the Game Plan. */
export type CheckIn = {
  id: string
  projectId: string
  by: string
  date: string
  status: Status
  done: string
  next: string
  blocked: string
  lastClientContact: string
  hours: number
}

// ---------- e-board ----------
export type Kpi = { id: string; memberId: string; owns: string; kpi: string; progress: number; due: string }

// ---------- outside world ----------
export type LeadStage = "new" | "contacted" | "scoping" | "sow" | "matched" | "passed"
export const leadStageLabel: Record<LeadStage, string> = {
  new: "New",
  contacted: "Contacted",
  scoping: "Scoping call",
  sow: "SOW sent",
  matched: "Team matched",
  passed: "Not a fit",
}
export const leadStages: LeadStage[] = ["new", "contacted", "scoping", "sow", "matched"]
export type Lead = {
  id: string
  code: string
  org: string
  contact: string
  email: string
  type: string
  need: string
  stage: LeadStage
  created: string
}

export type ApplicantStage = "applied" | "interview" | "offer" | "joined" | "declined"
export const applicantStageLabel: Record<ApplicantStage, string> = {
  applied: "Applied",
  interview: "Coffee chat",
  offer: "Offer",
  joined: "Joined",
  declined: "Closed",
}
export const applicantStages: ApplicantStage[] = ["applied", "interview", "offer", "joined"]
export type Applicant = {
  id: string
  code: string
  name: string
  email: string
  year: number
  major: string
  interests: string[]
  why: string
  stage: ApplicantStage
  created: string
}

export type MentorSignup = { id: string; name: string; email: string; year: number; now: string; expertise: string; created: string }

export type Event = { id: string; title: string; date: string; kind: "General" | "Workshop" | "Showcase" | "E-board"; host: string }

// ---------- learning ----------
export type Lesson = { id: string; title: string; minutes: number; body: string }
export type Module = { id: string; title: string; blurb: string; for: Role | "all"; lessons: Lesson[] }

// ---------- automations ----------
export type Automation = {
  id: string
  name: string
  when: string
  does: string
  channel: "Email" | "Slack" | "Email + Slack"
  on: boolean
}

export type Activity = { id: string; at: string; text: string }

export type State = {
  v: number
  me: string
  members: Member[]
  mentors: Mentor[]
  projects: Project[]
  tasks: Task[]
  checkins: CheckIn[]
  kpis: Kpi[]
  leads: Lead[]
  applicants: Applicant[]
  mentorSignups: MentorSignup[]
  events: Event[]
  progress: Record<string, string[]> // memberId -> completed lesson ids
  automations: Automation[]
  activity: Activity[]
}

// ---------- dates ----------
export const SEED_TODAY = "2026-12-03"
const DAY = 86400000
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const addDays = (date: string, n: number) => iso(new Date(date + "T12:00:00Z").getTime() + n * DAY)
export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + "T12:00:00Z").getTime() - new Date(a + "T12:00:00Z").getTime()) / DAY)

export function relDay(date: string, today: string) {
  const n = daysBetween(today, date)
  if (n === 0) return "Today"
  if (n === 1) return "Tomorrow"
  if (n === -1) return "Yesterday"
  if (n < 0 && n > -14) return `${-n} days ago`
  if (n > 0 && n < 7) return `In ${n} days`
  return fmtShort(date)
}
export const fmtShort = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
export const fmtLong = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })

export const initials = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")

export const progressOf = (p: Project) =>
  p.milestones.length ? Math.round((p.milestones.filter((m) => m.done).length / p.milestones.length) * 100) : 0

/** Game Plan rule: red flag after 14 days without client contact. */
export const STALE_DAYS = 14
export function contactAge(p: Project, today: string) {
  return p.lastClientContact ? daysBetween(p.lastClientContact, today) : undefined
}

// ---------- seed ----------
export const seed: State = {
  v: 2,
  me: "e1",
  members: [
    { id: "e1", name: "Jordan Avery", role: "eboard", title: "Executive Director", year: 2027, major: "Mechanical Engineering", skills: ["Client relations", "Strategy"] },
    { id: "e2", name: "Sam Whitfield", role: "eboard", title: "G&A Coordinator", year: 2027, major: "Economics", skills: ["Finance", "Excel", "Operations"] },
    { id: "e3", name: "Priya Raman", role: "eboard", title: "Community Outreach", year: 2028, major: "Environmental Science", skills: ["Outreach", "Research"] },
    { id: "e4", name: "Maya Ortiz", role: "eboard", title: "Campus Outreach", year: 2028, major: "Psychology", skills: ["Events", "Recruiting"] },
    { id: "e5", name: "Leo Brennan", role: "eboard", title: "Treasurer & PR", year: 2028, major: "Economics", skills: ["Finance", "Alumni relations"] },
    { id: "e6", name: "Ana Souza", role: "eboard", title: "Marketing Director", year: 2028, major: "English", skills: ["Brand", "Content"] },
    { id: "e7", name: "Elena Park", role: "eboard", title: "Director of Consulting", year: 2027, major: "Computer Science", skills: ["Training", "SOPs"] },
    { id: "p1", name: "Riley Chen", role: "pm", year: 2028, major: "Studio Art", skills: ["Marketing", "Design"] },
    { id: "p2", name: "Aidan Novak", role: "pm", year: 2027, major: "Computer Science", skills: ["Full-stack", "Product"], international: true },
    { id: "p3", name: "Sofia Kaminski", role: "pm", year: 2028, major: "Computer Science", skills: ["Backend", "Databases"] },
    { id: "p4", name: "Dev Malhotra", role: "pm", year: 2028, major: "Biology", skills: ["Healthcare", "Outreach"] },
    { id: "a1", name: "Noor Haque", role: "analyst", year: 2029, major: "Economics", skills: ["Marketing", "Research"] },
    { id: "a2", name: "Mateo Ruiz", role: "analyst", year: 2028, major: "Graphic Design", skills: ["Design", "Social media"] },
    { id: "a3", name: "Zara Khan", role: "analyst", year: 2029, major: "Mathematics", skills: ["Data", "Excel"], international: true },
    { id: "a4", name: "Cole Foster", role: "analyst", year: 2028, major: "Computer Science", skills: ["Frontend", "Forms"] },
    { id: "a5", name: "Joe Castillo", role: "analyst", year: 2029, major: "Computer Science", skills: ["Backend", "Hardware"] },
    { id: "a6", name: "Casey Moore", role: "analyst", year: 2029, major: "Accounting", skills: ["Accounting", "QuickBooks"] },
  ],
  mentors: [
    { id: "m1", name: "Hannah Lowe", year: 2019, now: "Controller, regional housing non-profit", industry: "Non-profit finance", expertise: ["Grant accounting", "QuickBooks", "FP&A"], touchpoints: 0 },
    { id: "m2", name: "Marcus Bell", year: 2016, now: "Senior Software Engineer", industry: "Technology", expertise: ["Full-stack", "Product"], projectId: "internal-platform", touchpoints: 1 },
    { id: "m3", name: "Claire Duval", year: 2018, now: "Brand Director", industry: "Marketing", expertise: ["Non-profit comms", "Brand", "Design"], touchpoints: 0 },
    { id: "m4", name: "Raj Patel", year: 2014, now: "Practice Administrator", industry: "Healthcare", expertise: ["Health IT", "EHR", "Operations"], touchpoints: 0 },
    { id: "m5", name: "Emily Tran", year: 2020, now: "Water Resources Engineer", industry: "Environmental", expertise: ["Water quality", "Civil engineering", "GIS"], touchpoints: 0 },
  ],
  projects: [
    {
      id: "bcni-marketing",
      name: "Marketing & Communications",
      client: "BCNi",
      sector: "Non-profit",
      summary:
        "A fast-growing Schenectady housing non-profit with no dedicated marketing staff. The team builds repeatable systems for telling its story and trains staff to carry them forward.",
      goals: ["Meet the Team page", "Interactive project map", "Donation page redesign", "Repeatable content calendar", "Donor lookbook"],
      status: "on_track",
      emId: "e1",
      pmId: "p1",
      team: ["a1", "a2"],
      weeks: "10–12 weeks",
      teamSize: "~4",
      nextMilestone: "Winter scope and owners set",
      due: "2027-01-04",
      lastClientContact: "2026-11-18",
      mentorNeed: "Non-profit comms or brand designer; GIS / data-viz for the map",
      milestones: [
        { id: "mk1", title: "Discovery", due: "2026-10-02", done: true },
        { id: "mk2", title: "Presentation template drafts", due: "2026-10-22", done: true },
        { id: "mk3", title: "Program deck to client executive board", due: "2026-11-12", done: true },
        { id: "mk4", title: "Winter scope and owners", due: "2027-01-04", done: false },
        { id: "mk5", title: "Meet the Team page and map live", due: "2027-02-12", done: false },
      ],
      deliverables: [
        { id: "mkd1", title: "Presentation template", done: true },
        { id: "mkd2", title: "Program presentation", done: true },
        { id: "mkd3", title: "Meet the Team page", done: false },
        { id: "mkd4", title: "Interactive project map", done: false },
        { id: "mkd5", title: "Content calendar", done: false },
      ],
      public: true,
      impact: "Presented to the client’s executive board",
      skills: ["Marketing", "Design", "Social media"],
    },
    {
      id: "bcni-finance",
      name: "Financial Systems & Operations",
      client: "BCNi",
      sector: "Non-profit",
      summary:
        "Work alongside a non-profit CFO to replace a grant-by-column budget workbook with a model that updates itself as grants change, with consistent staff allocation and a clear leadership view.",
      goals: [
        "Adding a grant is fast and low-risk",
        "Staff-to-grant allocation and fringe are consistent and auditable",
        "Leadership sees balances, admin funds, terms, accrual and cash",
      ],
      status: "at_risk",
      emId: "e1",
      pmId: "e2",
      team: ["a3"],
      weeks: "10–12 weeks",
      teamSize: "~4",
      nextMilestone: "Phase 1: current-state audit",
      due: "2026-12-18",
      blocker: "Understaffed: needs two more analysts",
      lastClientContact: "2026-10-28",
      mentorNeed: "Non-profit controller, grant accountant, or FP&A modeler (QuickBooks)",
      milestones: [
        { id: "fi1", title: "Phase 1: map QuickBooks → Excel, log inefficiencies", due: "2026-12-18", done: false },
        { id: "fi2", title: "Phase 2: compare options, design data structure", due: "2027-01-15", done: false },
        { id: "fi3", title: "Mid-project client check-in", due: "2027-02-01", done: false },
        { id: "fi4", title: "Phase 3: adjust model with client", due: "2027-03-05", done: false },
        { id: "fi5", title: "Final model and presentation", due: "2027-03-12", done: false },
      ],
      deliverables: [
        { id: "fid1", title: "Current-state audit report", done: false },
        { id: "fid2", title: "Recommendation and design memo", done: false },
        { id: "fid3", title: "Working model, user guide, presentation", done: false },
      ],
      public: true,
      skills: ["Finance", "Excel", "Accounting", "Data"],
    },
    {
      id: "inventory",
      name: "Inventory Management",
      client: "Family-services non-profit",
      sector: "Non-profit",
      summary:
        "Continuing work for a local non-profit that supports young parents, including a free store for food, clothes and toys. Web design, forms, a backend database and physical iterations of an inventory system.",
      goals: ["Signed SOW", "Refactored inventory codebase", "Staff-ready intake forms"],
      status: "stalled",
      emId: "e1",
      pmId: "p3",
      team: ["a4", "a5"],
      weeks: "10–12 weeks",
      teamSize: "~3",
      nextMilestone: "Meeting booked or go / no-go decision",
      due: "2026-12-11",
      blocker: "Awaiting signed SOW",
      lastClientContact: "2026-10-14",
      mentorNeed: "Full-stack engineer plus a retail / non-profit operations person",
      milestones: [
        { id: "in1", title: "Inherited code audit", due: "2026-10-20", done: true },
        { id: "in2", title: "Signed SOW", due: "2026-12-11", done: false },
        { id: "in3", title: "Refactor complete", due: "2027-01-29", done: false },
      ],
      deliverables: [
        { id: "ind1", title: "Refactored codebase with docs", done: false },
        { id: "ind2", title: "Intake forms", done: false },
      ],
      public: true,
      skills: ["Full-stack", "Databases", "Forms", "Hardware"],
    },
    {
      id: "internal-platform",
      name: "UCC Platform",
      client: "UCC (internal)",
      sector: "Internal",
      summary:
        "Design and build UCC’s own project-management platform: task tracking, the weekly PM check-in, automated reminders, and integrations with Slack, email and AI tools.",
      goals: ["Master tracker", "Weekly PM check-in form", "Automatic reminders and digest"],
      status: "unstaffed",
      emId: "e1",
      pmId: "p2",
      team: [],
      weeks: "10–12 weeks",
      teamSize: "2–4",
      onCampus: true,
      nextMilestone: "PM confirmed and MVP scope set",
      due: "2026-12-04",
      blocker: "No analysts yet",
      mentorNeed: "Software engineer or product manager",
      mentorId: "m2",
      milestones: [
        { id: "ip1", title: "Confirm PM and MVP scope", due: "2026-12-04", done: false },
        { id: "ip2", title: "Recruit 2–3 analysts", due: "2027-01-08", done: false },
        { id: "ip3", title: "MVP live", due: "2027-02-05", done: false },
      ],
      deliverables: [
        { id: "ipd1", title: "Frontend prototype", done: true },
        { id: "ipd2", title: "Backend + auth", done: false },
        { id: "ipd3", title: "Slack and email automations", done: false },
      ],
      public: true,
      skills: ["Full-stack", "Product", "Automation"],
    },
    {
      id: "healthcare",
      name: "Healthcare Initiative",
      client: "Hometown Health Centers + private practices",
      sector: "Healthcare",
      summary:
        "Operations, outreach and workflow tools for Schenectady health organizations: EHR and voice-to-text setup guides, process mapping, patient-outreach marketing. No patient data.",
      goals: ["One-page pitch", "Signed SOW", "Process maps"],
      status: "pipeline",
      pmId: "p4",
      team: [],
      weeks: "8–10 weeks",
      teamSize: "3–4",
      nextMilestone: "Rebook the leadership meeting",
      due: "2027-01-15",
      lastClientContact: "2026-10-28",
      mentorNeed: "Healthcare admin or health-IT (EHR) professional",
      milestones: [
        { id: "hc1", title: "Leadership meeting", due: "2027-01-15", done: false },
        { id: "hc2", title: "Kickoff and SOW", due: "2027-01-15", done: false },
      ],
      deliverables: [],
      public: true,
      skills: ["Healthcare", "Operations", "Marketing"],
    },
    {
      id: "environmental",
      name: "Hans Groot Kill",
      client: "On campus, with Biology and ASCE",
      sector: "Environmental",
      summary:
        "A year-long project on contamination in the stream that runs through campus: monthly water testing with equipment and training provided, community awareness, and a data report and map for the city.",
      goals: ["Monthly water samples", "Community awareness campaign", "Report and map for the city"],
      status: "pipeline",
      pmId: "e3",
      team: [],
      weeks: "Year-long",
      teamSize: "Open",
      onCampus: true,
      nextMilestone: "Faculty meeting and first sampling date",
      due: "2027-01-08",
      lastClientContact: "2026-11-01",
      mentorNeed: "Environmental / civil engineer or water-quality scientist",
      milestones: [
        { id: "en1", title: "Faculty kickoff", due: "2027-01-08", done: false },
        { id: "en2", title: "First water sample", due: "2027-01-22", done: false },
        { id: "en3", title: "Define three initiatives", due: "2027-01-22", done: false },
      ],
      deliverables: [],
      public: true,
      skills: ["Research", "Data", "Outreach"],
    },
  ],
  tasks: [
    { id: "t1", projectId: "bcni-finance", title: "Send CFO three meeting options and the SOW", assigneeId: "e2", due: "2026-12-02", status: "todo" },
    { id: "t2", projectId: "bcni-finance", title: "Map the budget workbook to QuickBooks", assigneeId: "a3", due: "2026-12-14", status: "doing" },
    { id: "t3", projectId: "bcni-marketing", title: "Put winter deliverables in the tracker with owners", assigneeId: "p1", due: "2027-01-04", status: "todo" },
    { id: "t4", projectId: "bcni-marketing", title: "Interview staff for Meet the Team bios", assigneeId: "a1", due: "2027-01-15", status: "todo" },
    { id: "t5", projectId: "inventory", title: "Post refactor summary and repo link", assigneeId: "p3", due: "2026-12-07", status: "doing" },
    { id: "t6", projectId: "inventory", title: "Follow up with client on the SOW", assigneeId: "e1", due: "2026-12-04", status: "todo" },
    { id: "t7", projectId: "internal-platform", title: "Confirm PM and MVP scope", assigneeId: "p2", due: "2026-12-04", status: "todo" },
    { id: "t8", projectId: "healthcare", title: "Draft a one-page pitch for health orgs", assigneeId: "p4", due: "2026-12-12", status: "todo" },
    { id: "t9", projectId: "environmental", title: "Book faculty meeting for week 1", assigneeId: "e3", due: "2026-12-18", status: "todo" },
    { id: "t10", projectId: "bcni-marketing", title: "Draft LinkedIn case-study post", assigneeId: "a2", due: "2026-12-10", status: "todo" },
  ],
  checkins: [
    { id: "c1", projectId: "bcni-marketing", by: "p1", date: "2026-11-29", status: "on_track", done: "Program deck presented; thank-you from the CEO.", next: "Scope winter deliverables.", blocked: "", lastClientContact: "2026-11-18", hours: 6 },
    { id: "c2", projectId: "inventory", by: "p3", date: "2026-11-29", status: "stalled", done: "Refactored the data layer.", next: "Hand off a summary.", blocked: "Waiting on the client to sign the SOW.", lastClientContact: "2026-10-14", hours: 4 },
  ],
  kpis: [
    { id: "k1", memberId: "e1", owns: "Client relationships; EM on all projects", kpi: "5–6 staffed projects with SOWs", progress: 35, due: "2027-01-15" },
    { id: "k2", memberId: "e2", owns: "Master tracker and weekly check-ins", kpi: "100% PM check-ins every week", progress: 40, due: "2027-03-12" },
    { id: "k3", memberId: "e3", owns: "Environmental lead; client feedback", kpi: "First water sample by week 3", progress: 15, due: "2027-01-22" },
    { id: "k4", memberId: "e4", owns: "Meeting redesign and events calendar", kpi: "Average attendance ≥ 70%", progress: 20, due: "2027-03-12" },
    { id: "k5", memberId: "e5", owns: "Alumni mentorship and finances", kpi: "A mentor on every project", progress: 17, due: "2027-01-22" },
    { id: "k6", memberId: "e6", owns: "Recruitment campaign and case study", kpi: "10 new members in week 1", progress: 10, due: "2027-01-08" },
    { id: "k7", memberId: "e7", owns: "Analyst training and SOPs", kpi: "3 workshops: Excel, AI tools, client comms", progress: 33, due: "2027-02-26" },
  ],
  leads: [
    { id: "l1", code: "UCC-3301", org: "Sample retailer", contact: "Owner", email: "", type: "Small business", need: "Sustainability audit and CRM processes.", stage: "contacted", created: "2026-11-20" },
    { id: "l2", code: "UCC-3302", org: "Sample youth program", contact: "Program lead", email: "", type: "Non-profit", need: "Excel automation for reporting.", stage: "new", created: "2026-11-24" },
    { id: "l3", code: "UCC-3303", org: "Sample community center", contact: "Director", email: "", type: "Non-profit", need: "Informational pamphlets.", stage: "scoping", created: "2026-11-10" },
    { id: "l4", code: "UCC-3304", org: "Sample museum", contact: "Education team", email: "", type: "Non-profit", need: "To be scoped.", stage: "new", created: "2026-11-26" },
    { id: "l5", code: "UCC-3305", org: "Sample watershed group", contact: "Staff", email: "", type: "Non-profit", need: "Partner on stream monitoring.", stage: "contacted", created: "2026-11-15" },
  ],
  applicants: [],
  mentorSignups: [],
  events: [
    { id: "ev1", title: "PM standup", date: "2026-12-07", kind: "E-board", host: "e2" },
    { id: "ev2", title: "Member availability poll closes", date: "2026-12-14", kind: "General", host: "e4" },
    { id: "ev3", title: "Kickoff general meeting", date: "2027-01-05", kind: "General", host: "e1" },
    { id: "ev4", title: "Workshop: AI tools for consultants", date: "2027-01-19", kind: "Workshop", host: "e7" },
    { id: "ev5", title: "Workshop: Excel modeling", date: "2027-02-02", kind: "Workshop", host: "e7" },
    { id: "ev6", title: "Showcase night", date: "2027-03-11", kind: "Showcase", host: "e4" },
  ],
  progress: {},
  automations: [
    { id: "au1", name: "Sunday check-in reminder", when: "Sundays, 10 am", does: "Asks each PM for the 2-minute weekly check-in.", channel: "Email + Slack", on: true },
    { id: "au2", name: "Monday digest", when: "Mondays, 8 am", does: "Sends the e-board one summary: status changes, flags, what’s due this week.", channel: "Email", on: true },
    { id: "au3", name: "14-day contact flag", when: "Daily", does: "Flags any project with no client contact in 14 days and pings the PM and EM.", channel: "Slack", on: true },
    { id: "au4", name: "New partner request", when: "On submit", does: "Posts new requests to #pipeline and emails the partner their tracking code.", channel: "Email + Slack", on: true },
    { id: "au5", name: "Applicant welcome", when: "On submit", does: "Emails applicants their status link and next coffee-chat slots.", channel: "Email", on: true },
    { id: "au6", name: "Mentor touchpoint nudge", when: "Weeks 2, 5, 8", does: "Reminds mentors and PMs to hold the scheduled touchpoint.", channel: "Email", on: false },
  ],
  activity: [
    { id: "ac1", at: "2026-11-29", text: "Riley checked in on Marketing & Communications: on track" },
    { id: "ac2", at: "2026-11-29", text: "Sofia checked in on Inventory Management" },
    { id: "ac3", at: "2026-11-26", text: "New lead added to the pipeline" },
  ],
}

// ---------- learning content ----------
export const modules: Module[] = [
  {
    id: "welcome",
    title: "Welcome to UCC",
    blurb: "How we work, who does what, and what’s expected of you.",
    for: "all",
    lessons: [
      { id: "w1", title: "Why UCC exists", minutes: 3, body: "UCC gives students real professional experience, gives Schenectady and the Union network access to rising talent, and strengthens community relations. Every project is pro bono." },
      { id: "w2", title: "How a project runs", minutes: 5, body: "Intake → scoping call → Statement of Work → kickoff → weekly work and check-ins → week 7 client feedback → final deliverable → week 10 client feedback and showcase." },
      { id: "w3", title: "Chain of command", minutes: 2, body: "Analyst → Project Manager → Executive Manager → Executive Director → Kenney Center staff advisor. Raise issues one step up, early." },
      { id: "w4", title: "Being an active member", minutes: 2, body: "You’re active if you’re on a project, on the e-board, or attend at least half of general meetings in a term. Only active members vote. Absence is fine; going silent isn’t." },
    ],
  },
  {
    id: "analyst",
    title: "Analyst essentials",
    blurb: "Deliver clean work, check it twice, and flag problems early.",
    for: "analyst",
    lessons: [
      { id: "an1", title: "Owning a deliverable", minutes: 4, body: "Know the deliverable, the due date and who reviews it. Break it into tasks in the Hub. Mark progress as you go so your PM never has to ask." },
      { id: "an2", title: "Quality-checking your work", minutes: 4, body: "Re-read against the SOW goal. Check numbers at the source. Have a teammate review anything client-facing." },
      { id: "an3", title: "Excel for consultants", minutes: 10, body: "Structured tables, lookups, pivot tables, and keeping inputs, calculations and outputs on separate sheets." },
      { id: "an4", title: "Using AI tools responsibly", minutes: 6, body: "Use AI to draft, research and check, never to invent facts. Never paste client data you wouldn’t email. Verify every number." },
    ],
  },
  {
    id: "pm",
    title: "Project manager playbook",
    blurb: "Run the team, own the client, and keep the tracker honest.",
    for: "pm",
    lessons: [
      { id: "pm1", title: "Writing the SOW", minutes: 8, body: "Goals (client and student), roles, phased milestones with dates, chain of command, client responsibilities, deliverables, and signatures. Use the template in Resources." },
      { id: "pm2", title: "The 2-minute weekly check-in", minutes: 2, body: "Every Sunday: status, what got done, what’s next, what’s blocked, last client contact. G&A reviews Sunday night; the director reads Monday." },
      { id: "pm3", title: "Client emails that get answered", minutes: 5, body: "One ask per email, a clear date, three time options, and a short recap of progress. Follow up after 4 business days." },
      { id: "pm4", title: "When a client goes quiet", minutes: 4, body: "Day 7: friendly bump. Day 14: the Hub flags it; loop in your EM. Day 21: EM reaches out directly and a go/no-go date is set." },
    ],
  },
  {
    id: "eboard",
    title: "E-board operations",
    blurb: "Run the club like a firm: KPIs, standups, and the pipeline.",
    for: "eboard",
    lessons: [
      { id: "eb1", title: "Owning a KPI", minutes: 3, body: "Each officer owns one winter KPI and one liaison project. Update your progress in the scoreboard weekly." },
      { id: "eb2", title: "The weekly standup", minutes: 3, body: "Twenty minutes: done, next, blocked. Decisions get written down in the Hub." },
      { id: "eb3", title: "Assigning projects", minutes: 4, body: "Assignment is based on skills (majors, minors, outside skills), professional goals, and team needs. International students can join on-campus and internal projects." },
      { id: "eb4", title: "Moving a lead through the pipeline", minutes: 4, body: "New → contacted → scoping call → SOW sent → team matched. Every partner gets a tracking code, so they can always check status themselves." },
    ],
  },
]

export const resources = [
  { title: "Statement of Work template", kind: "Template", note: "Goals, roles, milestones, chain of command, deliverables." },
  { title: "Client email templates", kind: "Template", note: "Kickoff, scheduling, follow-up, and wrap-up." },
  { title: "UCC Constitution", kind: "Policy", note: "Roles, membership, elections and project rules." },
  { title: "Brand kit", kind: "Design", note: "Logo, garnet and gold palette, and slide template." },
  { title: "Welcome to UCC video", kind: "Video", note: "Start here before your first meeting." },
  { title: "Final presentation template", kind: "Template", note: "Client-ready deck structure." },
]
