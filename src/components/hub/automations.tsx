"use client"

import { useEffect, useState } from "react"
import { Mail, MessageSquare, Database } from "lucide-react"
import { toast } from "sonner"
import { digestText } from "@/lib/insights"
import { actions, notify, useApp, useMe, useToday } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Empty, GhostButton, PageHeader, Section } from "./ui"

type Health = { slack: boolean; email: boolean; storage: boolean }

export function AutomationsView() {
  const s = useApp()
  const me = useMe()
  const today = useToday()
  const [health, setHealth] = useState<Health | null>(null)
  useEffect(() => {
    fetch("/api/notify")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ slack: false, email: false, storage: false }))
  }, [])

  if (me.role !== "eboard") return <Empty>Automations are managed by the e-board.</Empty>
  const digest = digestText(s, today)

  return (
    <>
      <PageHeader title="Automations" subtitle="The busywork, handled. Reminders, flags and digests run on their own." />

      <Section title="Connections">
        <div className="grid gap-3 sm:grid-cols-3">
          <Conn icon={MessageSquare} name="Slack" on={health?.slack} hint="SLACK_WEBHOOK_URL" />
          <Conn icon={Mail} name="Email" on={health?.email} hint="RESEND_API_KEY" />
          <Conn icon={Database} name="Shared storage" on={health?.storage} hint="BLOB_READ_WRITE_TOKEN" />
        </div>
      </Section>

      <Section title="Rules">
        <ul className="surface divide-y divide-black/[0.05]">
          {s.automations.map((a) => (
            <li key={a.id} className="flex items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">{a.name}</p>
                <p className="text-[13px] text-muted-foreground">{a.does}</p>
                <p className="mt-1 text-[12px] text-muted-foreground/80">
                  {a.when} · {a.channel}
                </p>
              </div>
              <Switch on={a.on} onChange={() => actions.toggleAutomation(a.id)} label={a.name} />
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Monday digest preview"
        aside={
          <GhostButton
            onClick={async () => {
              const r = await notify({ type: "digest", text: digest })
              if (r.delivered.length) toast.success(`Sent via ${r.delivered.join(" and ")}`)
              else toast("Preview only: connect Slack or email to send")
            }}
          >
            Send test
          </GhostButton>
        }
      >
        <pre className="surface overflow-x-auto p-5 font-sans text-[14px] leading-relaxed whitespace-pre-wrap text-foreground/85">{digest}</pre>
      </Section>
    </>
  )
}

function Conn({ icon: Icon, name, on, hint }: { icon: typeof Mail; name: string; on?: boolean; hint: string }) {
  return (
    <div className="surface flex items-center gap-3 p-4">
      <span className={cn("flex size-9 items-center justify-center rounded-xl", on ? "bg-success/10 text-success" : "bg-secondary text-muted-foreground")}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-medium">{name}</p>
        <p className="truncate text-[12px] text-muted-foreground">{on === undefined ? "Checking…" : on ? "Connected" : `Add ${hint}`}</p>
      </div>
    </div>
  )
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={cn("relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors", on ? "bg-success" : "bg-black/15")}
    >
      <span className={cn("absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
    </button>
  )
}
