import { applicantStageLabel, leadStageLabel } from "@/lib/data"
import { readState, storageConfigured } from "@/lib/server/storage"

// Public status lookup by tracking code. Returns only the stage and the
// requester's own name: nothing else from the Hub.

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code")?.trim().toUpperCase() ?? ""
  if (!/^(UCC|APP)-\d{4}$/.test(code)) return Response.json({ found: false }, { status: 400 })
  if (!storageConfigured()) return Response.json({ found: false, configured: false })
  const s = await readState()
  const lead = s?.leads.find((l) => l.code === code)
  if (lead) return Response.json({ found: true, kind: "lead", name: lead.org, stage: lead.stage, label: leadStageLabel[lead.stage], created: lead.created })
  const app = s?.applicants.find((a) => a.code === code)
  if (app) return Response.json({ found: true, kind: "applicant", name: app.name.split(" ")[0], stage: app.stage, label: applicantStageLabel[app.stage], created: app.created })
  return Response.json({ found: false, configured: true })
}
