"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowUpRight, Building2, GraduationCap, HandHeart, Sparkles } from "lucide-react"
import { DesignSwitcher } from "./switcher"
import { CountUp, Reveal, TiltCard } from "@/components/motion"
import { impactStats, stories } from "@/lib/impact"
import { seed } from "@/lib/data"
import { cn } from "@/lib/utils"

const RATE = 60 // $/hr junior consultant equivalent

function Calculator() {
  const [students, setStudents] = useState(4)
  const [weeks, setWeeks] = useState(10)
  const [hours, setHours] = useState(5)
  const total = students * weeks * hours
  return (
    <div className="flex h-full flex-col">
      <p className="flex items-center gap-2 text-[13px] font-medium text-[#7d1b32]">
        <Sparkles className="size-4" /> What one team is worth
      </p>
      <p className="mt-4 text-6xl font-semibold tracking-[-0.04em] tabular-nums transition-all">${(total * RATE).toLocaleString("en-US")}</p>
      <p className="text-[14px] text-black/50">
        {total.toLocaleString("en-US")} hours of consulting, free to the partner
      </p>
      <div className="mt-8 space-y-5">
        {[
          { label: "Students", v: students, set: setStudents, min: 2, max: 8 },
          { label: "Weeks", v: weeks, set: setWeeks, min: 4, max: 12 },
          { label: "Hours / student / week", v: hours, set: setHours, min: 2, max: 10 },
        ].map((s) => (
          <label key={s.label} className="block">
            <span className="flex justify-between text-[13px]">
              <span className="text-black/60">{s.label}</span>
              <span className="font-semibold tabular-nums">{s.v}</span>
            </span>
            <input
              type="range"
              min={s.min}
              max={s.max}
              value={s.v}
              onChange={(e) => s.set(Number(e.target.value))}
              className="mt-2 w-full accent-[#7d1b32]"
            />
          </label>
        ))}
      </div>
    </div>
  )
}

const paths = [
  { icon: Building2, title: "I run an organization", body: "Get a free student team for a term.", href: "/partner", tone: "bg-[#7d1b32] text-white" },
  { icon: GraduationCap, title: "I’m a Union student", body: "Do real client work. Every major.", href: "/join", tone: "bg-[#ffd8a8]" },
  { icon: HandHeart, title: "I’m an alum", body: "Mentor a team, 5 hours a month.", href: "/people#mentor", tone: "bg-[#d6e4ff]" },
]

const dots = [
  [22, 38], [35, 52], [48, 30], [58, 62], [66, 44], [74, 28], [40, 70], [28, 60], [55, 48], [80, 58], [62, 74], [45, 20],
]

export function Bento() {
  const [story, setStory] = useState(0)
  return (
    <div className="min-h-dvh bg-[#f3f3f6] p-3 text-[#111] sm:p-5">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-3 py-3">
        <span className="flex items-center gap-2 font-semibold">
          <span className="size-7 rounded-lg bg-[#7d1b32]" /> UCC
        </span>
        <nav className="flex gap-1 text-[13px]">
          {[["Work", "/work"], ["People", "/people"], ["Hub", "/hub"]].map(([l, h]) => (
            <Link key={h} href={h} className="rounded-full px-3 py-1.5 hover:bg-black/5">
              {l}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto grid max-w-7xl auto-rows-[minmax(140px,auto)] grid-cols-1 gap-3 md:grid-cols-6">
        {/* Hero tile */}
        <Reveal className="rounded-[32px] bg-white p-8 sm:p-12 md:col-span-4 md:row-span-3">
          <p className="inline-flex rounded-full bg-[#7d1b32]/10 px-3 py-1 text-[12px] font-medium text-[#7d1b32]">Union Consulting Collaborative</p>
          <h1 className="mt-6 text-[clamp(44px,7vw,96px)] leading-[0.95] font-semibold tracking-[-0.045em]">
            Solve real problems.
            <br />
            <span className="bg-gradient-to-r from-[#7d1b32] via-[#c0485f] to-[#e2a35a] bg-clip-text text-transparent">Gain real experience.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-black/60">Union students doing free, professional consulting for the non-profits and small businesses of Schenectady.</p>
        </Reveal>

        {/* Calculator */}
        <Reveal delay={100} className="rounded-[32px] bg-white p-8 md:col-span-2 md:row-span-3">
          <Calculator />
        </Reveal>

        {/* Paths */}
        {paths.map((p, i) => (
          <Reveal key={p.title} delay={150 + i * 80} className="md:col-span-2">
            <Link href={p.href} className={cn("group flex h-full flex-col justify-between rounded-[32px] p-7 transition hover:scale-[1.015]", p.tone)}>
              <div className="flex items-start justify-between">
                <p.icon className="size-7" />
                <ArrowUpRight className="size-5 opacity-50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
              </div>
              <div className="mt-10">
                <p className="text-xl font-semibold tracking-tight">{p.title}</p>
                <p className="mt-1 opacity-70">{p.body}</p>
              </div>
            </Link>
          </Reveal>
        ))}

        {/* Stats */}
        {impactStats.map((s, i) => (
          <Reveal key={s.label} delay={i * 80} className="rounded-[32px] bg-white p-7 md:col-span-3">
            <p className="text-5xl font-semibold tracking-[-0.04em]">
              <CountUp to={s.value} suffix={s.suffix} />
            </p>
            <p className="mt-2 font-medium">{s.label}</p>
            <p className="text-[13px] text-black/50">{s.sub}</p>
          </Reveal>
        ))}

        {/* Photo */}
        <Reveal className="relative min-h-72 overflow-hidden rounded-[32px] md:col-span-3 md:row-span-2">
          <Image src="/team.jpg" alt="UCC consultants at work" fill className="object-cover" sizes="(min-width: 768px) 50vw, 100vw" />
          <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/80 p-4 backdrop-blur-xl">
            <p className="font-semibold">{seed.projects.length} projects this winter</p>
            <p className="text-[13px] text-black/60">Non-profit, healthcare, environmental and internal tools</p>
          </div>
        </Reveal>

        {/* Map */}
        <Reveal delay={100} className="relative overflow-hidden rounded-[32px] bg-[#111] p-7 text-white md:col-span-3 md:row-span-2">
          <p className="text-[13px] text-white/50">Where we work</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">All over the Capital Region.</p>
          <svg viewBox="0 0 100 90" className="absolute inset-x-0 bottom-0 h-3/4 w-full" aria-hidden>
            <path d="M5 70 C 25 55, 40 75, 55 58 S 85 40, 98 46" stroke="rgba(255,255,255,.12)" strokeWidth="6" fill="none" />
            {dots.map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="1.6" fill="#e2b86b" />
                <circle cx={x} cy={y} r="1.6" fill="none" stroke="#e2b86b" strokeWidth=".4">
                  <animate attributeName="r" values="1.6;6" dur="2.4s" begin={`${i * 0.25}s`} repeatCount="indefinite" />
                  <animate attributeName="opacity" values=".8;0" dur="2.4s" begin={`${i * 0.25}s`} repeatCount="indefinite" />
                </circle>
              </g>
            ))}
          </svg>
        </Reveal>

        {/* Stories */}
        <div className="rounded-[32px] bg-white p-8 sm:p-10 md:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-2xl font-semibold tracking-tight">Before and after</p>
            <div className="flex gap-1 rounded-full bg-black/5 p-1 text-[13px]">
              {stories.map((s, i) => (
                <button key={s.id} onClick={() => setStory(i)} className={cn("rounded-full px-3.5 py-1.5 font-medium transition", i === story ? "bg-white shadow-sm" : "text-black/50")}>
                  {s.title.split(" ").slice(0, 3).join(" ")}…
                </button>
              ))}
            </div>
          </div>
          <TiltCard className="mt-6 grid gap-3 rounded-3xl md:grid-cols-2">
            <div key={`b${story}`} className="animate-in fade-in rounded-3xl bg-black/[0.04] p-7">
              <p className="text-[12px] font-medium tracking-wide text-black/40 uppercase">Before</p>
              <p className="mt-2 text-xl leading-snug text-black/60">{stories[story].before}</p>
            </div>
            <div key={`a${story}`} className="animate-in fade-in slide-in-from-right-2 rounded-3xl bg-gradient-to-br from-[#7d1b32] to-[#a3364f] p-7 text-white">
              <p className="text-[12px] font-medium tracking-wide text-white/60 uppercase">After</p>
              <p className="mt-2 text-xl leading-snug">{stories[story].after}</p>
            </div>
          </TiltCard>
        </div>
      </main>
      <div className="h-24" />
      <DesignSwitcher />
    </div>
  )
}
