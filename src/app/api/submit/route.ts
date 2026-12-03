import { fanout, siteUrl } from "@/lib/server/notify"
import { storageConfigured, updateState } from "@/lib/server/storage"
import type { Applicant, Lead, MentorSignup } from "@/lib/data"

// Append-only intake for the public site. Visitors never read Hub data;
// they can only add a request, application, or mentor signup.

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "")
const today = () => new Date().toISOString().slice(0, 10)
const id = () => Math.random().toString(36).slice(2, 9)

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { kind?: string; data?: Record<string, unknown> } | null
  if (!body?.data) return Response.json({ ok: false }, { status: 400 })
  const d = body.data
  const track = siteUrl() ? `${siteUrl()}/track` : "/track"

  if (body.kind === "lead") {
    const lead: Lead = {
      id: id(),
      code: str(d.code, 12),
      org: str(d.org, 120),
      contact: str(d.contact, 120),
      email: str(d.email, 200),
      type: str(d.type, 60),
      need: str(d.need),
      stage: "new",
      created: today(),
    }
    if (!lead.org || !lead.email || !/^UCC-\d{4}$/.test(lead.code)) return Response.json({ ok: false }, { status: 400 })
    if (storageConfigured()) await updateState((s) => ({ ...s, leads: [lead, ...s.leads] }))
    const delivered = await fanout({
      slack: `:inbox_tray: New partner request from *${lead.org}* (${lead.type}) — ${lead.code}\n>${lead.need}`,
      eboard: { subject: `New partner request: ${lead.org}`, text: `${lead.contact} <${lead.email}>\n${lead.type}\n\n${lead.need}\n\nCode ${lead.code}` },
      person: {
        to: lead.email,
        subject: "We got your request — Union Consulting Collaborative",
        text: `Hi ${lead.contact || "there"},\n\nThanks for reaching out to UCC. Your tracking code is ${lead.code}. You can check where your request stands anytime at ${track}.\n\nSomeone from our team will be in touch within a week.\n\n— Union Consulting Collaborative`,
      },
    })
    return Response.json({ ok: true, delivered })
  }

  if (body.kind === "applicant") {
    const a: Applicant = {
      id: id(),
      code: str(d.code, 12),
      name: str(d.name, 120),
      email: str(d.email, 200),
      year: Number(d.year) || 0,
      major: str(d.major, 120),
      interests: Array.isArray(d.interests) ? d.interests.map((x) => str(x, 40)).slice(0, 8) : [],
      why: str(d.why),
      stage: "applied",
      created: today(),
    }
    if (!a.name || !a.email || !/^APP-\d{4}$/.test(a.code)) return Response.json({ ok: false }, { status: 400 })
    if (storageConfigured()) await updateState((s) => ({ ...s, applicants: [a, ...s.applicants] }))
    const delivered = await fanout({
      slack: `:wave: New member application from *${a.name}* (’${String(a.year).slice(2)}, ${a.major})`,
      person: {
        to: a.email,
        subject: "Your UCC application",
        text: `Hi ${a.name.split(" ")[0]},\n\nThanks for applying to the Union Consulting Collaborative! Your code is ${a.code}; check your status anytime at ${track}.\n\nWe'll reach out to set up a quick coffee chat.\n\n— UCC Campus Outreach`,
      },
    })
    return Response.json({ ok: true, delivered })
  }

  if (body.kind === "mentor") {
    const m: MentorSignup = {
      id: id(),
      name: str(d.name, 120),
      email: str(d.email, 200),
      year: Number(d.year) || 0,
      now: str(d.now, 200),
      expertise: str(d.expertise, 300),
      created: today(),
    }
    if (!m.name || !m.email) return Response.json({ ok: false }, { status: 400 })
    if (storageConfigured()) await updateState((s) => ({ ...s, mentorSignups: [m, ...s.mentorSignups] }))
    const delivered = await fanout({
      slack: `:mortar_board: New alumni mentor: *${m.name}* ’${String(m.year).slice(2)} — ${m.now}`,
      person: {
        to: m.email,
        subject: "Thank you for mentoring with UCC",
        text: `Hi ${m.name.split(" ")[0]},\n\nThank you for offering to mentor a UCC team. It's under five hours a month: three touchpoints per term. We'll match you with a project that fits your background and introduce you to the team.\n\n— UCC Alumni Relations`,
      },
    })
    return Response.json({ ok: true, delivered })
  }

  return Response.json({ ok: false }, { status: 400 })
}
