import { statusLabel, type Status } from "@/lib/data"
import { channels, fanout } from "@/lib/server/notify"
import { passcodeOk, storageConfigured } from "@/lib/server/storage"

// Hub → people. GET reports which channels are connected; POST sends an
// internal event (check-in, test digest) to Slack and the e-board inbox.

export async function GET() {
  return Response.json({ ...channels(), storage: storageConfigured() })
}

export async function POST(req: Request) {
  if (!passcodeOk(req)) return Response.json({ delivered: [] }, { status: 401 })
  const e = (await req.json().catch(() => null)) as
    | { type: "checkin"; project: string; pm: string; status: Status; blocked: string }
    | { type: "digest"; text: string }
    | null
  if (!e) return Response.json({ delivered: [] }, { status: 400 })

  if (e.type === "checkin") {
    const flag = e.status !== "on_track" || e.blocked
    const text = `${flag ? ":warning:" : ":white_check_mark:"} *${e.pm}* checked in on *${e.project}*: ${statusLabel[e.status] ?? e.status}${e.blocked ? `\n>Blocked: ${e.blocked}` : ""}`
    const delivered = await fanout({ slack: text, eboard: flag ? { subject: `Check-in flag: ${e.project}`, text } : undefined })
    return Response.json({ delivered, preview: text })
  }
  if (e.type === "digest") {
    const delivered = await fanout({ slack: "```" + e.text.slice(0, 3500) + "```", eboard: { subject: "UCC Monday digest", text: e.text } })
    return Response.json({ delivered, preview: e.text })
  }
  return Response.json({ delivered: [] }, { status: 400 })
}
