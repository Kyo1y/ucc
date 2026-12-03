import { checkinCoverage, digestText, flags } from "@/lib/insights"
import { fanout } from "@/lib/server/notify"
import { readState } from "@/lib/server/storage"

// Scheduled jobs (see vercel.json). Vercel Cron calls these with
// `Authorization: Bearer $CRON_SECRET`.
//   ?job=digest   Mondays   → e-board digest
//   ?job=checkin  Sundays   → remind PMs who haven't checked in
//   ?job=flags    daily     → 14-day client-contact flags

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 })
  const job = new URL(req.url).searchParams.get("job")
  const s = await readState()
  if (!s) return Response.json({ ok: false, reason: "No shared state yet" })
  const today = new Date().toISOString().slice(0, 10)
  const on = (id: string) => s.automations.find((a) => a.id === id)?.on

  if (job === "digest" && on("au2")) {
    const text = digestText(s, today)
    return Response.json({ ok: true, delivered: await fanout({ slack: "```" + text + "```", eboard: { subject: "UCC Monday digest", text } }) })
  }
  if (job === "checkin" && on("au1")) {
    const missing = checkinCoverage(s, today).missing
    if (!missing.length) return Response.json({ ok: true, skipped: "All in" })
    const names = missing.map((p) => `${p.name} (${s.members.find((m) => m.id === p.pmId)?.name.split(" ")[0] ?? "PM"})`)
    return Response.json({ ok: true, delivered: await fanout({ slack: `:spiral_calendar_pad: Sunday check-in reminder: ${names.join(", ")}. Two minutes in the Hub.` }) })
  }
  if (job === "flags" && on("au3")) {
    const red = flags(s, today).filter((f) => f.text.startsWith("No client contact"))
    if (!red.length) return Response.json({ ok: true, skipped: "No stale projects" })
    const lines = red.map((f) => `• ${s.projects.find((p) => p.id === f.projectId)?.name}: ${f.text}`)
    return Response.json({ ok: true, delivered: await fanout({ slack: `:rotating_light: Client contact flags\n${lines.join("\n")}` }) })
  }
  return Response.json({ ok: true, skipped: "Job off or unknown" })
}
