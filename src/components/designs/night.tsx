"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ArrowRight } from "lucide-react"
import { DesignSwitcher } from "./switcher"
import { Reveal, TiltCard } from "@/components/motion"
import { dollarValue, impactStats, stories } from "@/lib/impact"
import { seed } from "@/lib/data"

/** 0→1 progress of an element scrolling through the viewport. */
function useScrollProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [p, setP] = useState(0)
  useEffect(() => {
    const on = () => {
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const total = r.height - window.innerHeight
      setP(Math.min(1, Math.max(0, -r.top / (total || 1))))
    }
    on()
    window.addEventListener("scroll", on, { passive: true })
    window.addEventListener("resize", on)
    return () => {
      window.removeEventListener("scroll", on)
      window.removeEventListener("resize", on)
    }
  }, [])
  return [ref, p] as const
}

const statement =
  "Every hour a Union student gives is an hour a food pantry, a clinic, or a family business gets back. That is the whole idea."

export function Night() {
  const hero = useRef<HTMLDivElement>(null)
  const [wordsRef, wp] = useScrollProgress<HTMLDivElement>()
  const [meterRef, mp] = useScrollProgress<HTMLDivElement>()
  const words = statement.split(" ")
  const ease = 1 - Math.pow(1 - mp, 3)

  return (
    <div className="min-h-dvh bg-[#08080a] text-[#f5f5f7] selection:bg-[#b3263f]/40">
      {/* Hero with cursor light */}
      <section
        ref={hero}
        onMouseMove={(e) => {
          const r = hero.current!.getBoundingClientRect()
          hero.current!.style.setProperty("--x", `${e.clientX - r.left}px`)
          hero.current!.style.setProperty("--y", `${e.clientY - r.top}px`)
        }}
        className="relative flex min-h-dvh flex-col overflow-hidden"
        style={{ background: "radial-gradient(600px circle at var(--x,50%) var(--y,40%), rgba(179,38,63,.35), transparent 60%)" }}
      >
        <div className="glow pointer-events-none absolute inset-0 opacity-40" />
        <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 text-[13px]">
          <span className="font-semibold tracking-tight">UCC</span>
          <nav className="flex gap-6 text-white/60">
            <a href="#impact" className="hover:text-white">Impact</a>
            <Link href="/partner" className="hover:text-white">Partner</Link>
            <Link href="/join" className="hover:text-white">Join</Link>
          </nav>
        </header>
        <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-24">
          <p className="text-[13px] font-medium tracking-[0.2em] text-[#e2b86b] uppercase">Union Consulting Collaborative</p>
          <h1 className="mt-6 text-[clamp(52px,9vw,128px)] leading-[0.92] font-semibold tracking-[-0.045em]">
            Solve real
            <br />
            problems.
            <span className="block bg-gradient-to-r from-white/30 to-white/10 bg-clip-text text-transparent">Gain real experience.</span>
          </h1>
          <div className="mt-12 flex flex-wrap gap-4">
            <Link href="/partner" className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-medium text-black transition hover:gap-3">
              Partner with us <ArrowRight className="size-4" />
            </Link>
            <Link href="/join" className="rounded-full px-6 py-3 text-[15px] font-medium text-white/80 ring-1 ring-white/20 transition hover:bg-white/10">
              Join as a student
            </Link>
          </div>
        </div>
        <p className="relative pb-8 text-center text-[12px] tracking-[0.2em] text-white/30 uppercase">Scroll</p>
      </section>

      {/* Word-by-word statement */}
      <div ref={wordsRef} className="relative h-[220vh]">
        <div className="sticky top-0 flex h-dvh items-center">
          <p className="mx-auto max-w-5xl px-6 text-[clamp(32px,5vw,64px)] leading-[1.15] font-semibold tracking-[-0.03em]">
            {words.map((w, i) => (
              <span key={i} className="transition-colors duration-300" style={{ color: i / words.length < wp * 1.15 ? "#f5f5f7" : "rgba(245,245,247,.15)" }}>
                {w}{" "}
              </span>
            ))}
          </p>
        </div>
      </div>

      {/* Scroll-driven impact meter */}
      <div id="impact" ref={meterRef} className="relative h-[260vh]">
        <div className="sticky top-0 flex h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
          <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(${40 + ease * 50}% ${30 + ease * 40}% at 50% 55%, rgba(179,38,63,${0.15 + ease * 0.35}), transparent 70%)` }} />
          <p className="relative text-[13px] tracking-[0.2em] text-white/50 uppercase">Donated consulting value</p>
          <p className="relative mt-4 text-[clamp(64px,15vw,220px)] leading-none font-semibold tracking-[-0.05em] tabular-nums">
            ${Math.round(dollarValue.value * ease).toLocaleString("en-US")}
          </p>
          <div className="relative mt-10 h-1 w-full max-w-xl overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-gradient-to-r from-[#b3263f] to-[#e2b86b]" style={{ width: `${ease * 100}%` }} />
          </div>
          <div className="relative mt-12 grid w-full max-w-4xl grid-cols-2 gap-8 md:grid-cols-4">
            {impactStats.map((s, i) => (
              <div key={s.label} style={{ opacity: Math.min(1, Math.max(0, ease * 4 - i * 0.6)), transform: `translateY(${(1 - Math.min(1, ease * 2)) * 20}px)` }}>
                <p className="text-4xl font-semibold tabular-nums">
                  {Math.round(s.value * ease).toLocaleString("en-US")}
                  {s.suffix}
                </p>
                <p className="mt-1 text-[13px] text-white/50">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stories */}
      <section className="mx-auto max-w-6xl px-6 py-32">
        <Reveal>
          <h2 className="text-5xl font-semibold tracking-[-0.03em]">What changed.</h2>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {stories.map((s, i) => (
            <Reveal key={s.id} delay={i * 120}>
              <TiltCard className="h-full rounded-3xl bg-white/[0.04] p-8 ring-1 ring-white/10">
                <p className="text-[12px] tracking-[0.15em] text-[#e2b86b] uppercase">{s.sector}</p>
                <h3 className="mt-3 text-2xl font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-5 text-[14px] text-white/40 line-through decoration-white/20">{s.before}</p>
                <p className="mt-3 leading-relaxed text-white/85">{s.after}</p>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Photo band */}
      <section className="relative h-[70vh] overflow-hidden">
        <Image src="/team.jpg" alt="UCC consultants at work" fill className="object-cover opacity-60" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-transparent to-[#08080a]" />
        <div className="absolute inset-x-0 bottom-16 mx-auto max-w-6xl px-6">
          <p className="max-w-xl text-3xl font-semibold tracking-tight">{seed.projects.length} projects this winter. Every one with a mentor.</p>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto grid max-w-6xl gap-5 px-6 py-32 pb-40 md:grid-cols-2">
        <Link href="/partner" className="group rounded-3xl bg-[#b3263f] p-10 transition hover:bg-[#c42d48]">
          <p className="text-[13px] text-white/70">For organizations</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight">Bring us a problem.</p>
          <p className="mt-8 inline-flex items-center gap-2 font-medium transition group-hover:gap-3">
            Start a request <ArrowRight className="size-4" />
          </p>
        </Link>
        <Link href="/join" className="group rounded-3xl bg-white/[0.06] p-10 ring-1 ring-white/10 transition hover:bg-white/10">
          <p className="text-[13px] text-white/50">For students</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight">Do real work this term.</p>
          <p className="mt-8 inline-flex items-center gap-2 font-medium transition group-hover:gap-3">
            Apply <ArrowRight className="size-4" />
          </p>
        </Link>
      </section>
      <DesignSwitcher dark />
    </div>
  )
}

