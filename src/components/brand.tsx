import { cn } from "@/lib/utils"
import { initials } from "@/lib/data"

/** Column mark: a nod to Union's Nott Memorial, drawn as three pillars. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6", className)}>
      <rect width="24" height="24" rx="6" fill="var(--primary)" />
      <path d="M6 9.5 12 6l6 3.5H6Z" fill="#fff" />
      <rect x="7" y="10.5" width="2" height="6" rx=".5" fill="#fff" />
      <rect x="11" y="10.5" width="2" height="6" rx=".5" fill="#fff" />
      <rect x="15" y="10.5" width="2" height="6" rx=".5" fill="#fff" />
      <rect x="6" y="17.5" width="12" height="1.6" rx=".5" fill="var(--gold)" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 text-[15px] font-semibold tracking-tight", className)}>
      <Mark />
      <span>
        UCC<span className="hidden font-normal text-muted-foreground sm:inline"> · Union Consulting Collaborative</span>
      </span>
    </span>
  )
}

const tints = ["#7d1b32", "#a9823c", "#3a5a7a", "#4f6b4a", "#6b4a6b", "#8a5a3a"]

export function Avatar({ name, size = 32, className }: { name: string; size?: number; className?: string }) {
  const tint = tints[name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % tints.length]
  return (
    <span
      title={name}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-medium text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: tint }}
    >
      {initials(name)}
    </span>
  )
}

export function Ring({ value, size = 40, stroke = 4 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="-rotate-90" aria-label={`${value}% complete`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (value / 100) * c}
        className="transition-[stroke-dashoffset] duration-700 ease-out"
      />
    </svg>
  )
}

export function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${value}%` }} />
    </div>
  )
}

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "gold"

export function Pill({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  const tones = {
    neutral: "bg-secondary text-muted-foreground",
    accent: "bg-accent text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    danger: "bg-destructive/10 text-destructive",
    gold: "bg-gold/10 text-gold",
  }
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  )
}
