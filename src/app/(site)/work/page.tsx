import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { seed, type Project } from "@/lib/data"

export const metadata: Metadata = { title: "Our work", description: "Current and recent UCC consulting projects." }

const recruiting = (p: Project) => p.status === "unstaffed" || p.status === "pipeline" || p.team.length < 3

export default function WorkPage() {
  const projects = seed.projects.filter((p) => p.public)
  const sectors = [...new Set(projects.map((p) => p.sector))]
  return (
    <div className="mx-auto max-w-6xl px-5 pt-20 pb-24">
      <p className="eyebrow reveal">Our work</p>
      <h1 className="display reveal mt-3 max-w-3xl">Projects with real stakes.</h1>
      <p className="lede reveal mt-5 max-w-2xl">
        Every engagement runs on a signed Statement of Work, with a project manager, an executive manager, and an alumni mentor.
      </p>

      {sectors.map((sector) => (
        <section key={sector} className="mt-20">
          <h2 className="mb-6 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{sector}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {projects
              .filter((p) => p.sector === sector)
              .map((p) => (
                <article id={p.id} key={p.id} className="surface flex scroll-mt-24 flex-col p-8">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[13px] text-muted-foreground">{p.client}</p>
                      <h3 className="mt-1 text-2xl font-semibold tracking-tight">{p.name}</h3>
                    </div>
                    {recruiting(p) && <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-[12px] font-medium text-primary">Recruiting</span>}
                  </div>
                  <p className="mt-4 flex-1 leading-relaxed text-foreground/80">{p.summary}</p>
                  {p.goals.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-1.5">
                      {p.goals.slice(0, 4).map((g) => (
                        <li key={g} className="rounded-full bg-secondary px-2.5 py-1 text-[12px] text-muted-foreground">
                          {g}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-6 flex items-center justify-between border-t border-black/[0.06] pt-5 text-[13px] text-muted-foreground">
                    <span>
                      {p.weeks} · team of {p.teamSize}
                      {p.onCampus && " · open to international students"}
                    </span>
                    {recruiting(p) && (
                      <Link href={`/join?project=${p.id}`} className="inline-flex items-center gap-1 font-medium text-primary">
                        Join <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                </article>
              ))}
          </div>
        </section>
      ))}

      <div className="mt-24 rounded-[28px] bg-secondary px-8 py-14 text-center">
        <h2 className="headline">Have a problem worth solving?</h2>
        <p className="lede mx-auto mt-3 max-w-lg">Non-profits, health organizations and small businesses in the Capital Region work with us for free.</p>
        <Link href="/partner" className="mt-8 inline-flex rounded-full bg-primary px-6 py-3 text-[15px] font-medium text-primary-foreground">
          Partner with us
        </Link>
      </div>
    </div>
  )
}
