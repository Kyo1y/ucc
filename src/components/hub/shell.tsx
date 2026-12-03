"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  Compass,
  Ellipsis,
  ChevronsUpDown,
  ClipboardCheck,
  FolderKanban,
  Home,
  Inbox,
  Lock,
  Search,
  Sparkles,
  Users,
  Workflow,
} from "lucide-react"
import { Avatar, Mark } from "@/components/brand"
import { roleLabel, type Role } from "@/lib/data"
import { actions, unlock, useApp, useMe, useSync } from "@/lib/store"
import { cn } from "@/lib/utils"
import { HubTour } from "./tour"

type NavItem = { href: string; label: string; icon: typeof Home; roles?: Role[] }
export const hubNav: NavItem[] = [
  { href: "/hub", label: "Today", icon: Home },
  { href: "/hub/projects", label: "Projects", icon: FolderKanban },
  { href: "/hub/check-in", label: "Check-in", icon: ClipboardCheck, roles: ["pm", "eboard"] },
  { href: "/hub/pipeline", label: "Pipeline", icon: Inbox, roles: ["eboard"] },
  { href: "/hub/people", label: "People", icon: Users },
  { href: "/hub/learn", label: "Learn", icon: BookOpen },
  { href: "/hub/automations", label: "Automations", icon: Workflow, roles: ["eboard"] },
]

export function HubShell({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const me = useMe()
  const items = hubNav.filter((i) => !i.roles || i.roles.includes(me.role))
  const active = (href: string) => (href === "/hub" ? path === "/hub" : path.startsWith(href))

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 md:flex">
        <Link href="/" className="flex items-center gap-2 px-2 text-[15px] font-semibold tracking-tight">
          <Mark /> UCC Hub
        </Link>
        <SearchButton />
        <nav className="mt-2 flex flex-col gap-0.5">
          {items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              data-tour={`nav-${i.label.toLowerCase().replace(" ", "-")}`}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[14px] text-foreground/75 transition hover:bg-sidebar-accent hover:text-foreground",
                active(i.href) && "bg-white font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04]",
              )}
            >
              <i.icon className={cn("size-4 text-muted-foreground", active(i.href) && "text-primary")} />
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <UserSwitcher />
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between border-b border-black/[0.06] px-4 md:hidden">
          <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold">
            <Mark /> Hub
          </Link>
          <UserSwitcher compact />
        </header>
        <LockBar />
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-8 pb-28 md:px-10 md:pt-12 md:pb-16">{children}</main>
      </div>

      {/* Mobile tab bar */}
      <nav className="glass fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-black/[0.06] pb-[env(safe-area-inset-bottom)] md:hidden">
        {(items.length > 5 ? items.slice(0, 4) : items).map((i) => (
          <Link
            key={i.href}
            href={i.href}
            data-tour={`nav-${i.label.toLowerCase().replace(" ", "-")}`}
            className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] text-muted-foreground", active(i.href) && "text-primary")}
          >
            <i.icon className="size-5" />
            {i.label}
          </Link>
        ))}
        {items.length > 5 && <MoreTab items={items.slice(4)} active={active} />}
      </nav>

      <CommandPalette />
      <HubTour />
    </div>
  )
}

function LockBar() {
  const sync = useSync()
  const [code, setCode] = useState("")
  if (sync !== "locked") return null
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        unlock(code)
      }}
      className="flex flex-wrap items-center justify-center gap-3 border-b border-black/[0.06] bg-accent px-5 py-2.5 text-[13px]"
    >
      <Lock className="size-3.5 text-primary" />
      <span>Enter the team passcode to see the club’s live tracker.</span>
      <input
        type="password"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className="h-8 w-36 rounded-lg bg-white px-3 ring-1 ring-black/10 outline-none focus:ring-ring"
        aria-label="Team passcode"
      />
      <button className="h-8 rounded-lg bg-primary px-3 font-medium text-primary-foreground">Unlock</button>
    </form>
  )
}

function SearchButton() {
  return (
    <button
      onClick={() => window.dispatchEvent(new Event("ucc:palette"))}
      data-tour="search"
      className="mt-5 mb-3 flex items-center gap-2 rounded-lg bg-black/[0.04] px-2.5 py-1.5 text-[13px] text-muted-foreground transition hover:bg-black/[0.06]"
    >
      <Search className="size-3.5" />
      Search
      <kbd className="ml-auto font-sans text-[11px] text-muted-foreground/70">⌘K</kbd>
    </button>
  )
}

function UserSwitcher({ compact }: { compact?: boolean }) {
  const s = useApp()
  const me = useMe()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [])
  const groups: Role[] = ["eboard", "pm", "analyst"]
  return (
    <div ref={ref} className="relative" data-tour="account">
      <button
        onClick={() => setOpen(!open)}
        className={cn("flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-sidebar-accent", compact && "w-auto")}
        aria-label="Switch account"
      >
        <Avatar name={me.name} size={28} />
        {!compact && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{me.name}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{me.title ?? roleLabel[me.role]}</span>
          </span>
        )}
        {!compact && <ChevronsUpDown className="size-3.5 text-muted-foreground" />}
      </button>
      {open && (
        <div
          className={cn(
            "animate-in fade-in zoom-in-95 absolute z-50 max-h-[70vh] w-64 overflow-auto rounded-xl bg-popover p-1.5 shadow-xl ring-1 ring-black/[0.08]",
            compact ? "top-full right-0 mt-2" : "bottom-full left-0 mb-2",
          )}
        >
          <button
            onClick={() => {
              setOpen(false)
              window.dispatchEvent(new Event("ucc:tour"))
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium hover:bg-secondary"
          >
            <Compass className="size-4 text-primary" /> Take the tour
          </button>
          <div className="my-1 h-px bg-black/[0.06]" />
          <p className="px-2.5 pt-1.5 pb-1 text-[11px] text-muted-foreground">Preview the Hub as…</p>
          {groups.map((g) => (
            <div key={g} className="py-1">
              <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground/80">{roleLabel[g]}</p>
              {s.members
                .filter((m) => m.role === g)
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      actions.switchUser(m.id)
                      setOpen(false)
                    }}
                    className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] hover:bg-secondary", m.id === me.id && "bg-secondary")}
                  >
                    <Avatar name={m.name} size={20} />
                    <span className="flex-1 truncate">{m.name}</span>
                    {m.title && <span className="truncate text-[11px] text-muted-foreground">{m.title}</span>}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function CommandPalette() {
  const s = useApp()
  const me = useMe()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [i, setI] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
      if (e.key === "Escape") setOpen(false)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener("keydown", onKey)
    window.addEventListener("ucc:palette", onOpen)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("ucc:palette", onOpen)
    }
  }, [])

  const results = useMemo(() => {
    const pages = hubNav
      .filter((n) => !n.roles || n.roles.includes(me.role))
      .map((n) => ({ label: n.label, hint: "Go to", href: n.href }))
    const projects = s.projects.map((p) => ({ label: p.name, hint: p.client, href: `/hub/projects?p=${p.id}` }))
    const people = s.members.map((m) => ({ label: m.name, hint: m.title ?? roleLabel[m.role], href: `/hub/people?m=${m.id}` }))
    const acts = [
      { label: "Submit weekly check-in", hint: "Action", href: "/hub/check-in" },
      { label: "Take the tour", hint: "Help", href: "#tour" },
      { label: "View public site", hint: "Action", href: "/" },
    ]
    const all = [...acts, ...pages, ...projects, ...people]
    const term = q.trim().toLowerCase()
    return (term ? all.filter((r) => (r.label + " " + r.hint).toLowerCase().includes(term)) : all).slice(0, 8)
  }, [q, s, me.role])

  if (!open) return null
  const go = (href: string) => {
    setOpen(false)
    setQ("")
    if (href === "#tour") return window.dispatchEvent(new Event("ucc:tour"))
    router.push(href)
  }
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/20 px-4 pt-[15vh] backdrop-blur-[2px]" onMouseDown={() => setOpen(false)}>
      <div className="animate-in fade-in zoom-in-95 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 border-b border-black/[0.06] px-4">
          <Sparkles className="size-4 text-primary" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setI(0)
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") setI((x) => Math.min(x + 1, results.length - 1))
              if (e.key === "ArrowUp") setI((x) => Math.max(x - 1, 0))
              if (e.key === "Enter" && results[i]) go(results[i].href)
            }}
            placeholder="Jump to a project, person, or page…"
            className="h-13 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground/70"
          />
        </div>
        <ul className="max-h-80 overflow-auto p-1.5">
          {results.map((r, idx) => (
            <li key={r.href + r.label}>
              <button
                onMouseEnter={() => setI(idx)}
                onClick={() => go(r.href)}
                className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[14px]", idx === i && "bg-secondary")}
              >
                <span>{r.label}</span>
                <span className="text-[12px] text-muted-foreground">{r.hint}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-6 text-center text-[14px] text-muted-foreground">No matches</li>}
        </ul>
      </div>
    </div>
  )
}

function MoreTab({ items, active }: { items: NavItem[]; active: (href: string) => boolean }) {
  const [open, setOpen] = useState(false)
  const on = items.some((i) => active(i.href))
  return (
    <>
      <button onClick={() => setOpen(true)} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] text-muted-foreground", on && "text-primary")}>
        <Ellipsis className="size-5" />
        More
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/20" onClick={() => setOpen(false)}>
          <div className="animate-in slide-in-from-bottom-4 absolute inset-x-3 bottom-3 rounded-3xl bg-white p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {items.map((i) => (
              <Link
                key={i.href}
                href={i.href}
                data-tour={`nav-${i.label.toLowerCase().replace(" ", "-")}`}
                onClick={() => setOpen(false)}
                className={cn("flex items-center gap-3 rounded-2xl px-4 py-3.5 text-[16px]", active(i.href) && "bg-secondary font-medium")}
              >
                <i.icon className="size-5 text-muted-foreground" /> {i.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
