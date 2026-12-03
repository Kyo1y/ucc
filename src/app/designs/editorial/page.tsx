import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Instrument_Serif } from "next/font/google"
import { DesignSwitcher } from "@/components/designs/switcher"
import { CountUp, Reveal } from "@/components/motion"
import { dollarValue, impactStats, stories } from "@/lib/impact"
import { seed } from "@/lib/data"

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" })

export const metadata: Metadata = { title: "Design B · Editorial", robots: { index: false } }

const ink = "#2a1a14"
const paper = "#f4eee4"

export default function Editorial() {
  const projects = seed.projects.filter((p) => p.public).slice(0, 4)
  return (
    <div className={`${serif.variable} min-h-dvh`} style={{ background: paper, color: ink }}>
      <style>{`.serif{font-family:var(--font-serif),Georgia,serif;font-weight:400}.ulink{background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat;transition:background-size .4s}.ulink:hover{background-size:100% 1px}`}</style>

      {/* Masthead */}
      <header className="mx-auto flex max-w-6xl items-center justify-between border-b px-6 py-5 text-[13px]" style={{ borderColor: `${ink}22` }}>
        <span className="serif text-2xl">Union Consulting Collaborative</span>
        <nav className="hidden gap-8 sm:flex">
          {["Work", "Impact", "Partner", "Join"].map((x) => (
            <a key={x} href={`#${x.toLowerCase()}`} className="ulink">
              {x}
            </a>
          ))}
        </nav>
      </header>

      {/* Cover */}
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-10">
        <p className="text-[12px] tracking-[0.2em] uppercase opacity-60">Vol. 3 · Winter 2027 · Schenectady, New York</p>
        <h1 className="serif mt-6 text-[clamp(56px,10vw,148px)] leading-[0.9] tracking-[-0.02em]">
          Solve real problems.
          <br />
          <em className="text-[#7d1b32]">Gain real experience.</em>
        </h1>
        <div className="mt-12 grid gap-10 md:grid-cols-[1.4fr_1fr]">
          <div className="relative aspect-[16/10] overflow-hidden rounded-sm">
            <Image src="/team.jpg" alt="UCC consultants at work" fill className="object-cover grayscale-[30%] sepia-[15%]" sizes="(min-width: 768px) 60vw, 100vw" />
          </div>
          <div className="flex flex-col justify-between">
            <p className="serif text-3xl leading-snug">
              <span className="float-left mr-3 text-[88px] leading-[0.8] text-[#7d1b32]">U</span>nion students, working for free, on the problems that local non-profits and small businesses don’t have the people to solve.
            </p>
            <div className="mt-8 flex gap-6 text-[15px]">
              <Link href="/partner" className="rounded-full px-6 py-3 text-white" style={{ background: "#7d1b32" }}>
                Bring us a problem
              </Link>
              <Link href="/join" className="ulink self-center">
                Join as a student →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Impact spread */}
      <section id="impact" className="mt-16 border-y" style={{ borderColor: `${ink}22` }}>
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="text-[12px] tracking-[0.2em] uppercase opacity-60">§ 1 — The ledger</p>
          <Reveal>
            <p className="serif mt-6 text-[clamp(72px,14vw,200px)] leading-none tracking-[-0.03em] text-[#7d1b32]">
              <CountUp to={dollarValue.value} prefix="$" />
            </p>
            <p className="serif mt-2 text-3xl italic">of consulting, given away.</p>
          </Reveal>
          <div className="mt-16 grid gap-0 sm:grid-cols-2 lg:grid-cols-4">
            {impactStats.map((s, i) => (
              <Reveal key={s.label} delay={i * 120} className="border-t py-6 pr-6 sm:border-l sm:pl-6 sm:first:border-l-0 sm:first:pl-0" >
                <p className="serif text-6xl">
                  <CountUp to={s.value} suffix={s.suffix} />
                </p>
                <p className="mt-2 text-[15px]">{s.label}</p>
                <p className="text-[13px] opacity-60">{s.sub}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Stories as articles */}
      <section id="work" className="mx-auto max-w-6xl px-6 py-24">
        <p className="text-[12px] tracking-[0.2em] uppercase opacity-60">§ 2 — Dispatches</p>
        <div className="mt-10 grid gap-14 md:grid-cols-3">
          {stories.map((s, i) => (
            <Reveal key={s.id} delay={i * 120}>
              <article>
                <p className="text-[12px] tracking-[0.15em] text-[#7d1b32] uppercase">{s.sector}</p>
                <h3 className="serif mt-3 text-4xl leading-tight">{s.title}</h3>
                <p className="mt-4 leading-relaxed opacity-70">
                  <span className="opacity-60">Before:</span> {s.before}
                </p>
                <p className="mt-3 leading-relaxed">
                  <span className="text-[#7d1b32]">After:</span> {s.after}
                </p>
                <p className="serif mt-6 border-l-2 pl-4 text-xl italic" style={{ borderColor: "#c9a46a" }}>
                  “{s.quote}”
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Index of projects */}
      <section className="border-t" style={{ borderColor: `${ink}22` }}>
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="text-[12px] tracking-[0.2em] uppercase opacity-60">§ 3 — Now in progress</p>
          <ol className="mt-8">
            {projects.map((p, i) => (
              <li key={p.id} className="group grid grid-cols-[40px_1fr_auto] items-baseline gap-4 border-b py-6 transition-colors hover:bg-[#7d1b32]/[0.04]" style={{ borderColor: `${ink}22` }}>
                <span className="serif text-xl opacity-50">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="serif text-3xl transition group-hover:text-[#7d1b32] sm:text-4xl">{p.name}</span>
                  <span className="mt-1 block text-[14px] opacity-60">{p.client}</span>
                </span>
                <span className="text-[13px] opacity-60">{p.weeks}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Two doors */}
      <section id="partner" className="grid md:grid-cols-2">
        <Link href="/partner" className="group p-12 text-white transition sm:p-20" style={{ background: "#7d1b32" }}>
          <p className="text-[12px] tracking-[0.2em] uppercase opacity-70">For organizations</p>
          <p className="serif mt-4 text-5xl leading-tight">Bring us a problem →</p>
          <p className="mt-4 max-w-sm opacity-80">A team, a project manager and an alumni mentor for a full term. Free.</p>
        </Link>
        <Link id="join" href="/join" className="group p-12 transition sm:p-20" style={{ background: "#e9dfcf" }}>
          <p className="text-[12px] tracking-[0.2em] uppercase opacity-60">For students</p>
          <p className="serif mt-4 text-5xl leading-tight">Do real work this term →</p>
          <p className="mt-4 max-w-sm opacity-70">Every major. No experience needed. A mentor on every team.</p>
        </Link>
      </section>
      <footer className="mx-auto max-w-6xl px-6 py-10 pb-28 text-[13px] opacity-60">ucconsulting@union.edu · Union College, Schenectady</footer>
      <DesignSwitcher />
    </div>
  )
}
