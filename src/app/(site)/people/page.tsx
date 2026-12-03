import type { Metadata } from "next"
import { Avatar } from "@/components/brand"
import { MentorForm } from "@/components/site/forms"
import { seed } from "@/lib/data"

export const metadata: Metadata = { title: "People", description: "UCC's leadership, project managers, and alumni mentors." }

export default function PeoplePage() {
  const eboard = seed.members.filter((m) => m.role === "eboard")
  const pms = seed.members.filter((m) => m.role === "pm")
  return (
    <div className="mx-auto max-w-6xl px-5 pt-20 pb-24">
      <p className="eyebrow reveal">People</p>
      <h1 className="display reveal mt-3 max-w-3xl">Students who run it like a firm.</h1>
      <p className="lede reveal mt-5 max-w-2xl">
        An elected executive board, project managers who own each client, and analysts across every major, backed by alumni.
      </p>

      <section className="mt-20">
        <h2 className="mb-8 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Executive board</h2>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {eboard.map((m) => (
            <li key={m.id}>
              <Avatar name={m.name} size={72} />
              <p className="mt-4 font-semibold">{m.name}</p>
              <p className="text-[14px] text-muted-foreground">{m.title}</p>
              <p className="mt-0.5 text-[13px] text-muted-foreground/80">
                ’{String(m.year).slice(2)} · {m.major}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20">
        <h2 className="mb-8 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Project managers</h2>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {pms.map((m) => (
            <li key={m.id}>
              <Avatar name={m.name} size={56} />
              <p className="mt-3 font-semibold">{m.name}</p>
              <p className="text-[13px] text-muted-foreground">
                ’{String(m.year).slice(2)} · {m.major}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20">
        <h2 className="mb-8 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Alumni mentors</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {seed.mentors.map((m) => (
            <li key={m.id} className="surface flex items-center gap-4 p-5">
              <Avatar name={m.name} size={44} />
              <div className="min-w-0">
                <p className="font-semibold">
                  {m.name} <span className="font-normal text-muted-foreground">’{String(m.year).slice(2)}</span>
                </p>
                <p className="truncate text-[13px] text-muted-foreground">{m.now}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="mentor" className="mt-24 grid scroll-mt-24 gap-12 rounded-[28px] bg-secondary p-8 sm:p-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">For alumni</p>
          <h2 className="headline mt-3">Mentor a team.</h2>
          <p className="lede mt-4">Under five hours a month: three touchpoints a term with students tackling a problem in your field. We handle the scheduling.</p>
        </div>
        <div className="surface p-6 sm:p-8">
          <MentorForm />
        </div>
      </section>
    </div>
  )
}
