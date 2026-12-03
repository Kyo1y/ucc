import { passcodeOk, readState, storageConfigured, writeState } from "@/lib/server/storage"
import type { State } from "@/lib/data"

// Shared Hub state. Read/write is gated by HUB_PASSCODE when it's set.
// Replace with real auth (Union Google SSO) when the backend lands.

export async function GET(req: Request) {
  if (!storageConfigured()) return Response.json({ configured: false })
  if (!passcodeOk(req)) return Response.json({ configured: true, locked: true }, { status: 401 })
  const state = await readState()
  return Response.json({ configured: true, state })
}

export async function PUT(req: Request) {
  if (!storageConfigured()) return Response.json({ ok: false, configured: false }, { status: 501 })
  if (!passcodeOk(req)) return Response.json({ ok: false }, { status: 401 })
  const body = (await req.json()) as { state?: State }
  if (!body.state || typeof body.state !== "object" || !Array.isArray(body.state.projects)) {
    return Response.json({ ok: false, error: "Invalid state" }, { status: 400 })
  }
  await writeState({ ...body.state, me: "" })
  return Response.json({ ok: true })
}
