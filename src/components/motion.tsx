"use client"

// Small, dependency-free motion kit: everything respects reduced motion.

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [threshold])
  return [ref, seen] as const
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Counts up from 0 when scrolled into view. */
export function CountUp({ to, prefix = "", suffix = "", duration = 1600, className }: { to: number; prefix?: string; suffix?: string; duration?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLSpanElement>(0.4)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!seen) return
    const d = reduced() ? 1 : duration
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / d)
      setN(Math.round(to * (1 - Math.pow(1 - p, 4))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [seen, to, duration])
  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}
      {n.toLocaleString("en-US")}
      {suffix}
    </span>
  )
}

/** Fades + lifts children in when scrolled into view. */
export function Reveal({ children, className, delay = 0, as: Tag = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.15)
  return (
    <Tag
      ref={ref as never}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn("transition-[opacity,transform,filter] duration-[900ms] ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none", seen ? "translate-y-0 opacity-100 blur-0" : "translate-y-6 opacity-0 blur-[2px]", className)}
    >
      {children}
    </Tag>
  )
}

/** Bar that grows to `value`% when visible. */
export function GrowBar({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.4)
  return (
    <div ref={ref} className={cn("h-2 overflow-hidden rounded-full bg-black/[0.06]", className)}>
      <div className={cn("h-full rounded-full bg-primary transition-[width] duration-[1400ms] ease-[cubic-bezier(.2,.7,.2,1)]", barClassName)} style={{ width: seen ? `${value}%` : "0%" }} />
    </div>
  )
}

/** Card that tilts toward the cursor and shows a soft spotlight. */
export function TiltCard({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el || reduced()) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty("--mx", `${x * 100}%`)
    el.style.setProperty("--my", `${y * 100}%`)
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 6}deg)`
  }
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = ""
  }
  return (
    <div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} className={cn("spotlight transition-transform duration-300 ease-out will-change-transform", className)}>
      {children}
    </div>
  )
}

/** Horizontally scrolling ticker. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  return (
    <div className={cn("marquee relative overflow-hidden", className)}>
      <div className="marquee-track flex w-max gap-12">
        {[...items, ...items].map((t, i) => (
          <span key={i} className="whitespace-nowrap">
            {t}
          </span>
        ))}
      </div>
    </div>
  )
}
