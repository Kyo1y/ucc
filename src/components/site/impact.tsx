"use client"

import { useState } from "react"
import { ArrowRight } from "lucide-react"
import { CountUp, GrowBar, Marquee, Reveal, TiltCard } from "@/components/motion"
import { dollarValue, impactStats, marqueeItems, outcomes, stories } from "@/lib/impact"
import { cn } from "@/lib/utils"

/** The flagship impact band used on the main site. */
export function ImpactSection() {
  const [active, setActive] = useState(0)
  const story = stories[active]
  return (
    <section className="relative overflow-hidden bg-[#0b0b0d] text-white">
      <div className="glow pointer-events-none absolute -inset-20 opacity-90" />
      <div className="relative mx-auto max-w-6xl px-5 pt-28 pb-20">
        <Reveal>
          <p className="text-[13px] font-medium tracking-wide text-gold">Our impact</p>
          <h2 className="mt-3 max-w-3xl text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-6xl">
            Real work for the people who keep Schenectady running.
          </h2>
        </Reveal>

        <Reveal delay={120} className="mt-16">
          <p className="text-[clamp(56px,11vw,150px)] leading-none font-semibold tracking-[-0.05em]">
            <CountUp to={dollarValue.value} prefix="$" />
          </p>
          <p className="mt-3 text-xl text-white/70">{dollarValue.label}, free to our partners.</p>
          <p className="mt-1 text-[13px] text-white/40">{dollarValue.note}</p>
        </Reveal>

        <div className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-white/10 md:grid-cols-4">
          {impactStats.map((s, i) => (
            <Reveal key={s.label} delay={i * 90} className="bg-[#0b0b0d]/80 p-7 backdrop-blur">
              <p className="text-5xl font-semibold tracking-tight">
                <CountUp to={s.value} suffix={s.suffix} />
              </p>
              <p className="mt-2 font-medium">{s.label}</p>
              <p className="mt-0.5 text-[13px] text-white/50">{s.sub}</p>
            </Reveal>
          ))}
        </div>

        {/* Before → after stories */}
        <div className="mt-24 grid gap-10 lg:grid-cols-[280px_1fr]">
          <div>
            <p className="text-[13px] font-medium tracking-wide text-white/50 uppercase">Before → after</p>
            <ul className="mt-5 space-y-1">
              {stories.map((s, i) => (
                <li key={s.id}>
                  <button
                    onClick={() => setActive(i)}
                    className={cn(
                      "w-full rounded-xl px-4 py-3 text-left transition",
                      i === active ? "bg-white text-black" : "text-white/60 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <span className="block text-[15px] font-medium">{s.title}</span>
                    <span className={cn("block text-[12px]", i === active ? "text-black/50" : "text-white/40")}>{s.sector}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <TiltCard className="rounded-3xl bg-white/[0.04] p-8 ring-1 ring-white/10 sm:p-10">
            <div key={story.id} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div className="grid gap-8 md:grid-cols-[1fr_auto_1fr] md:items-center">
                <div>
                  <p className="text-[12px] font-medium tracking-wide text-white/40 uppercase">Before</p>
                  <p className="mt-2 text-lg leading-relaxed text-white/60">{story.before}</p>
                </div>
                <ArrowRight className="hidden size-6 text-gold md:block" />
                <div>
                  <p className="text-[12px] font-medium tracking-wide text-gold uppercase">After</p>
                  <p className="mt-2 text-lg leading-relaxed">{story.after}</p>
                </div>
              </div>
              <blockquote className="mt-10 border-t border-white/10 pt-6 text-xl font-medium tracking-tight text-balance">
                “{story.quote}”<span className="mt-2 block text-[13px] font-normal text-white/40">{story.who}</span>
              </blockquote>
            </div>
          </TiltCard>
        </div>

        <div className="mt-24 grid gap-8 md:grid-cols-3">
          {outcomes.map((o, i) => (
            <Reveal key={o.label} delay={i * 100}>
              <div className="flex items-baseline justify-between">
                <p className="text-[15px] text-white/70">{o.label}</p>
                <p className="text-2xl font-semibold">
                  <CountUp to={o.value} suffix="%" />
                </p>
              </div>
              <GrowBar value={o.value} className="mt-3 bg-white/10" barClassName="bg-gradient-to-r from-primary to-gold" />
            </Reveal>
          ))}
        </div>
      </div>
      <Marquee items={marqueeItems} className="relative border-t border-white/10 py-6 text-[15px] text-white/40" />
    </section>
  )
}
