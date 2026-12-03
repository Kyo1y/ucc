"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Check, CheckCircle2, Copy } from "lucide-react"
import { applicantStageLabel, applicantStages, leadStageLabel, leadStages, seed } from "@/lib/data"
import { actions, getState } from "@/lib/store"
import { cn } from "@/lib/utils"

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] text-muted-foreground">{hint}</span>}
    </label>
  )
}

function Submit({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) {
  return (
    <button disabled={disabled} className="h-12 w-full rounded-full bg-primary text-[15px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-[0.99] disabled:opacity-40">
      {children}
    </button>
  )
}

function Done({ title, body, code }: { title: string; body: string; code?: string }) {
  const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.scrollIntoView({ block: "center", behavior: "smooth" }), [])
  return (
    <div ref={ref} className="reveal py-6 text-center">
      <CheckCircle2 className="mx-auto size-14 text-success" strokeWidth={1.5} />
      <h2 className="mt-6 text-[28px] font-semibold tracking-tight">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-[15px] text-muted-foreground">{body}</p>
      {code && (
        <>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(code)
              setCopied(true)
            }}
            className="mx-auto mt-8 flex items-center gap-3 rounded-2xl bg-secondary px-6 py-4 font-mono text-2xl tracking-wider"
            aria-label="Copy tracking code"
          >
            {code}
            {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4 text-muted-foreground" />}
          </button>
          <Link href={`/track?code=${code}`} className="mt-6 inline-block text-[15px] font-medium text-primary">
            Track status →
          </Link>
        </>
      )}
    </div>
  )
}

export function PartnerForm() {
  const [f, setF] = useState({ org: "", contact: "", email: "", type: "Non-profit", need: "" })
  const [code, setCode] = useState("")
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  if (code) return <Done title="Request received" body="We’ll be in touch within a week. Save this code to check where things stand." code={code} />
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        setCode(actions.submitLead(f))
      }}
    >
      <Field label="Organization">
        <input required className="field" value={f.org} onChange={set("org")} autoComplete="organization" />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name">
          <input required className="field" value={f.contact} onChange={set("contact")} autoComplete="name" />
        </Field>
        <Field label="Email">
          <input required type="email" className="field" value={f.email} onChange={set("email")} autoComplete="email" />
        </Field>
      </div>
      <Field label="Type of organization">
        <div className="flex flex-wrap gap-2">
          {["Non-profit", "Small business", "Healthcare", "Public sector", "Other"].map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setF({ ...f, type: t })}
              className={cn("rounded-full px-4 py-2 text-[14px] ring-1 transition", f.type === t ? "bg-foreground text-background ring-foreground" : "ring-black/10 hover:ring-black/25")}
            >
              {t}
            </button>
          ))}
        </div>
      </Field>
      <Field label="What could a student team help with?" hint="A few sentences is plenty. We’ll figure out the details together.">
        <textarea required className="field h-32 py-3" value={f.need} onChange={set("need")} />
      </Field>
      <Submit disabled={!f.org || !f.email || !f.need}>Send request</Submit>
      <p className="text-center text-[12px] text-muted-foreground">Free for partners. No commitment until a Statement of Work is signed.</p>
    </form>
  )
}

export function JoinForm() {
  const params = useSearchParams()
  const pre = params.get("project")
  const projects = seed.projects.filter((p) => p.public)
  const [f, setF] = useState({ name: "", email: "", year: "2029", major: "", why: "" })
  const [interests, setInterests] = useState<string[]>(pre ? [projects.find((p) => p.id === pre)?.name ?? ""].filter(Boolean) : [])
  const [code, setCode] = useState("")
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  if (code) return <Done title="Application sent" body="We’ll reach out to set up a quick coffee chat. Check your status any time." code={code} />
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        setCode(actions.submitApplication({ ...f, year: Number(f.year), interests }))
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name">
          <input required className="field" value={f.name} onChange={set("name")} autoComplete="name" />
        </Field>
        <Field label="Union email">
          <input required type="email" className="field" value={f.email} onChange={set("email")} placeholder="you@union.edu" />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Class year">
          <select className="field" value={f.year} onChange={set("year")}>
            {[2027, 2028, 2029, 2030].map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </Field>
        <Field label="Major(s)">
          <input required className="field" value={f.major} onChange={set("major")} />
        </Field>
      </div>
      <Field label="Projects that interest you" hint="Pick any. We assign by skills, goals, and what each team needs.">
        <div className="flex flex-wrap gap-2">
          {projects.map((p) => {
            const on = interests.includes(p.name)
            return (
              <button
                type="button"
                key={p.id}
                onClick={() => setInterests(on ? interests.filter((x) => x !== p.name) : [...interests, p.name])}
                className={cn("rounded-full px-4 py-2 text-[14px] ring-1 transition", on ? "bg-foreground text-background ring-foreground" : "ring-black/10 hover:ring-black/25")}
              >
                {p.name}
              </button>
            )
          })}
        </div>
      </Field>
      <Field label="Why UCC?">
        <textarea required className="field h-28 py-3" value={f.why} onChange={set("why")} />
      </Field>
      <Submit disabled={!f.name || !f.email || !f.major || !f.why}>Apply</Submit>
    </form>
  )
}

export function MentorForm() {
  const [f, setF] = useState({ name: "", email: "", year: "", now: "", expertise: "" })
  const [done, setDone] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  if (done) return <Done title="Thank you" body="We’ll match you with a team that fits your background and send an intro." />
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        actions.submitMentor({ ...f, year: Number(f.year) })
        setDone(true)
      }}
    >
      <div className="grid gap-5 sm:grid-cols-[1fr_120px]">
        <Field label="Name">
          <input required className="field" value={f.name} onChange={set("name")} autoComplete="name" />
        </Field>
        <Field label="Class of">
          <input required inputMode="numeric" pattern="(19|20)[0-9]{2}" title="Four-digit class year" maxLength={4} className="field" value={f.year} onChange={set("year")} placeholder="2018" />
        </Field>
      </div>
      <Field label="Email">
        <input required type="email" className="field" value={f.email} onChange={set("email")} autoComplete="email" />
      </Field>
      <Field label="What you do now">
        <input required className="field" value={f.now} onChange={set("now")} placeholder="Controller at a regional non-profit" />
      </Field>
      <Field label="Where you could help">
        <input className="field" value={f.expertise} onChange={set("expertise")} placeholder="Grant accounting, QuickBooks, FP&A" />
      </Field>
      <Submit disabled={!f.name || !f.email || !f.now}>Sign up to mentor</Submit>
    </form>
  )
}

type TrackResult = { found: boolean; configured?: boolean; kind?: "lead" | "applicant"; name?: string; stage?: string; label?: string }

export function TrackLookup() {
  const params = useSearchParams()
  const [code, setCode] = useState(params.get("code") ?? "")
  const [res, setRes] = useState<TrackResult | null>(null)
  const [loading, setLoading] = useState(false)

  const lookup = async (c: string) => {
    const norm = c.trim().toUpperCase()
    setLoading(true)
    let r: TrackResult = await fetch(`/api/track?code=${encodeURIComponent(norm)}`)
      .then((x) => x.json())
      .catch(() => ({ found: false }))
    // Offline preview: fall back to this browser's own submissions.
    if (!r.found && r.configured === false) {
      const s = getState()
      const lead = s.leads.find((l) => l.code === norm)
      const app = s.applicants.find((a) => a.code === norm)
      if (lead) r = { found: true, kind: "lead", name: lead.org, stage: lead.stage, label: leadStageLabel[lead.stage] }
      else if (app) r = { found: true, kind: "applicant", name: app.name.split(" ")[0], stage: app.stage, label: applicantStageLabel[app.stage] }
    }
    setRes(r)
    setLoading(false)
  }

  // Arriving from a confirmation link: look it up right away.
  const initial = useRef(params.get("code"))
  useEffect(() => {
    if (initial.current) lookup(initial.current)
    initial.current = null
  }, [])

  const steps: { key: string; label: string }[] =
    res?.kind === "applicant" ? applicantStages.map((k) => ({ key: k, label: applicantStageLabel[k] })) : leadStages.map((k) => ({ key: k, label: leadStageLabel[k] }))
  const idx = steps.findIndex((x) => x.key === res?.stage)

  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          lookup(code)
        }}
      >
        <input
          className="field h-12 flex-1 font-mono text-[17px] tracking-wider uppercase"
          placeholder="UCC-1234"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="Tracking code"
        />
        <button className="h-12 rounded-full bg-primary px-6 text-[15px] font-medium text-primary-foreground disabled:opacity-40" disabled={!code || loading}>
          {loading ? "…" : "Track"}
        </button>
      </form>

      {res && !res.found && <p className="reveal mt-8 text-center text-[15px] text-muted-foreground">We couldn’t find that code. Check for typos, or email ucconsulting@union.edu.</p>}
      {res?.found && (
        <div className="reveal surface mt-10 p-8">
          <p className="text-[13px] text-muted-foreground">{res.kind === "lead" ? "Partner request" : "Application"}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{res.name}</h2>
          {res.stage === "passed" || res.stage === "declined" ? (
            <p className="mt-6 text-[15px] text-muted-foreground">This one is closed. Thank you for reaching out, and we’d love to hear from you again.</p>
          ) : (
            <ol className="mt-8 space-y-0">
              {steps.map((st, i) => (
                <li key={st.key} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className={cn("flex size-6 items-center justify-center rounded-full text-[11px] font-semibold", i <= idx ? "bg-primary text-white" : "bg-secondary text-muted-foreground")}>
                      {i < idx ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    {i < steps.length - 1 && <span className={cn("my-1 h-6 w-px", i < idx ? "bg-primary" : "bg-black/10")} />}
                  </div>
                  <p className={cn("pt-0.5 text-[15px]", i === idx ? "font-semibold" : i < idx ? "text-foreground/70" : "text-muted-foreground")}>
                    {st.label}
                    {i === idx && <span className="ml-2 text-[13px] font-normal text-primary">Current</span>}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  )
}
