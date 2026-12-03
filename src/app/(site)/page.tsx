import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { seed } from "@/lib/data"
import { Avatar } from "@/components/brand"

const steps = [
  { n: "01", title: "Tell us the problem", body: "A five-minute form. No cost, no commitment. You get a tracking code right away." },
  { n: "02", title: "We scope it together", body: "A project manager meets you, then sends a Statement of Work with goals, milestones and deliverables." },
  { n: "03", title: "A team delivers", body: "Eight to twelve weeks of focused work, regular check-ins, and a final recommendation you can act on." },
]

const offers = [
  { title: "Real clients", body: "Work directly with local non-profits, health organizations and small businesses." },
  { title: "Mini-internships", body: "Scoped, term-length engagements with real deliverables and a signed SOW." },
  { title: "A sharper résumé", body: "Leave with work you can point to, and the skills behind it." },
  { title: "Mentors", body: "Every project is paired with an alumni mentor already working in the field." },
]

export default function Home() {
  const work = seed.projects.filter((p) => p.public && p.sector !== "Internal").slice(0, 3)
  const mentors = seed.mentors.slice(0, 4)
  const stats = [
    { k: "Active projects", v: String(seed.projects.filter((p) => p.status !== "complete").length) },
    { k: "Sectors", v: String(new Set(seed.projects.map((p) => p.sector)).size) },
    { k: "Weeks per engagement", v: "8–12" },
    { k: "Cost to partners", v: "$0" },
  ]

  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pt-20 pb-14 text-center sm:pt-28">
        <p className="eyebrow reveal">Union Consulting Collaborative</p>
        <h1 className="display reveal mx-auto mt-4 max-w-4xl [animation-delay:80ms]">
          Solve real problems.
          <br />
          <span className="text-muted-foreground/55">Gain real experience.</span>
        </h1>
        <p className="lede reveal mx-auto mt-6 max-w-2xl [animation-delay:160ms]">
          Union College students delivering free, professional consulting to the non-profits and small businesses that make Schenectady work.
        </p>
        <div className="reveal mt-9 flex flex-col items-center justify-center gap-4 [animation-delay:240ms] sm:flex-row sm:gap-6">
          <Link href="/partner" className="rounded-full bg-primary px-6 py-3 text-[15px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90">
            Partner with us
          </Link>
          <Link href="/join" className="group inline-flex items-center gap-1 text-[15px] font-medium text-primary">
            Join as a student <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

      <section className="reveal mx-auto max-w-6xl px-5 [animation-delay:320ms]">
        <div className="relative aspect-[16/8] overflow-hidden rounded-[28px] bg-muted shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]">
          <Image src="/team.jpg" alt="UCC consultants working through a client model together" fill priority className="object-cover" sizes="(min-width: 1152px) 1152px, 100vw" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <dl className="grid grid-cols-2 gap-y-10 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.k} className="flex flex-col-reverse text-center">
              <dt className="mt-1 text-[13px] text-muted-foreground">{s.k}</dt>
              <dd className="text-4xl font-semibold tracking-tight tabular-nums">{s.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-y border-black/[0.06] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <p className="eyebrow">For partners</p>
          <h2 className="headline mt-3 max-w-xl">Free consulting, run like a real firm.</h2>
          <div className="mt-14 grid gap-10 sm:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n}>
                <p className="font-mono text-[13px] text-gold">{s.n}</p>
                <h3 className="mt-3 text-xl font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap gap-6 text-[15px]">
            <Link href="/partner" className="group inline-flex items-center gap-1 font-medium text-primary">
              Start a request <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link href="/track" className="text-muted-foreground hover:text-foreground">
              Track an existing request
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Our work</p>
            <h2 className="headline mt-3">Small teams. Real outcomes.</h2>
          </div>
          <Link href="/work" className="hidden shrink-0 items-center gap-1 text-[15px] font-medium text-primary sm:inline-flex">
            All projects <ArrowUpRight className="size-4" />
          </Link>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {work.map((p) => (
            <Link key={p.id} href={`/work#${p.id}`} className="surface group flex flex-col p-7 transition hover:-translate-y-0.5 hover:shadow-lg">
              <p className="text-[13px] text-muted-foreground">{p.sector}</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight">{p.name}</h3>
              <p className="mt-3 line-clamp-4 flex-1 leading-relaxed text-muted-foreground">{p.summary}</p>
              <p className="mt-6 text-[13px] font-medium text-primary">{p.impact ?? `${p.weeks} · team of ${p.teamSize}`}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-foreground text-background">
        <div className="mx-auto grid max-w-6xl gap-14 px-5 py-24 md:grid-cols-2">
          <div>
            <p className="text-[13px] font-medium tracking-wide text-gold">For students</p>
            <h2 className="headline mt-3">The experience internships ask for, before the internship.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-background/60">Every major is welcome. On-campus projects are open to international students.</p>
            <Link href="/join" className="mt-8 inline-flex rounded-full bg-background px-6 py-3 text-[15px] font-medium text-foreground transition hover:bg-background/90">
              Apply to join
            </Link>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            {offers.map((o) => (
              <div key={o.title}>
                <h3 className="font-semibold">{o.title}</h3>
                <p className="mt-1.5 leading-relaxed text-background/60">{o.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="grid items-center gap-12 md:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="eyebrow">Alumni</p>
            <h2 className="headline mt-3">Mentor a team. Five hours a month.</h2>
            <p className="lede mt-4">Three touchpoints a term with students working on a problem in your field. It’s the most useful hour of their week.</p>
            <Link href="/people#mentor" className="group mt-8 inline-flex items-center gap-1 text-[15px] font-medium text-primary">
              Become a mentor <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
          <ul className="surface divide-y divide-black/[0.06]">
            {mentors.map((a) => (
              <li key={a.id} className="flex items-center gap-4 px-6 py-4">
                <Avatar name={a.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.name}</p>
                  <p className="truncate text-[13px] text-muted-foreground">{a.now}</p>
                </div>
                <span className="text-[13px] text-muted-foreground tabular-nums">’{String(a.year).slice(2)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
