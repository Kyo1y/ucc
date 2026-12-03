"use client"

import { useEffect } from "react"
import { Check, Trash2, X } from "lucide-react"
import { Avatar, Pill } from "@/components/brand"
import { relDay, statusLabel, statusTone, type Status, type Task } from "@/lib/data"
import { actions, useApp, useToday } from "@/lib/store"
import { cn } from "@/lib/utils"

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="reveal mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Section({ title, aside, children, className }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("reveal mb-12", className)}>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function StatusPill({ status }: { status: Status }) {
  return (
    <Pill tone={statusTone[status]}>
      <span className="size-1.5 rounded-full bg-current" />
      {statusLabel[status]}
    </Pill>
  )
}

export function PrimaryButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-[14px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40",
        className,
      )}
    />
  )
}

export function GhostButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium text-primary transition hover:bg-accent", className)}
    />
  )
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full ring-1 ring-black/20 transition",
        checked ? "bg-primary ring-primary" : "hover:ring-primary/60",
      )}
    >
      {checked && <Check className="size-3 text-white" strokeWidth={3} />}
    </button>
  )
}

export function TaskRow({ task, showProject = true, onDelete }: { task: Task; showProject?: boolean; onDelete?: () => void }) {
  const s = useApp()
  const today = useToday()
  const project = s.projects.find((p) => p.id === task.projectId)
  const who = s.members.find((m) => m.id === task.assigneeId)
  const overdue = task.status !== "done" && task.due < today
  const done = task.status === "done"
  return (
    <li className="group flex items-center gap-3.5 px-5 py-3.5">
      <Checkbox checked={done} label={`Mark ${task.title} ${done ? "not done" : "done"}`} onChange={() => actions.setTaskStatus(task.id, done ? "todo" : "done")} />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[15px]", done && "text-muted-foreground line-through")}>{task.title}</p>
        {showProject && project && <p className="truncate text-[13px] text-muted-foreground">{project.name}</p>}
      </div>
      {onDelete && (
        <button onClick={onDelete} aria-label="Delete task" className="rounded p-1 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:text-destructive focus:opacity-100">
          <Trash2 className="size-3.5" />
        </button>
      )}
      <span className={cn("shrink-0 text-[13px] tabular-nums", overdue ? "font-medium text-destructive" : "text-muted-foreground")}>{relDay(task.due, today)}</span>
      {who && <Avatar name={who.name} size={24} />}
    </li>
  )
}

/** Right-side sheet (full screen on phones). */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: React.ReactNode; title: string }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", k)
      document.body.style.overflow = ""
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal aria-label={title}>
      <div className="animate-in fade-in absolute inset-0 bg-black/20 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-in slide-in-from-right-8 absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-background shadow-2xl duration-300 sm:rounded-l-3xl">
        <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 z-10 rounded-full bg-secondary p-2 transition hover:bg-black/10">
          <X className="size-4" />
        </button>
        <div className="flex-1 overflow-y-auto px-6 pt-8 pb-12 sm:px-8">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="surface px-5 py-8 text-center text-[14px] text-muted-foreground">{children}</p>
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="surface p-5">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-[28px] font-semibold tracking-tight tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-[12px] text-muted-foreground">{sub}</p>}
    </div>
  )
}
