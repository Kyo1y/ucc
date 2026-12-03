import "server-only"
import { get, put } from "@vercel/blob"
import { seed, type State } from "@/lib/data"

// Shared state as one private JSON document in Vercel Blob.
// A deliberate stopgap until the real backend/database lands: simple,
// cheap, and enough for one club's tracker.

const PATH = "ucc/state.json"

export const storageConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN)

export async function readState(): Promise<State | null> {
  if (!storageConfigured()) return null
  const res = await get(PATH, { access: "private", useCache: false })
  if (!res || res.statusCode !== 200) return null
  const text = await new Response(res.stream).text()
  const parsed = JSON.parse(text) as State
  return parsed.v === seed.v ? parsed : null
}

export async function writeState(state: State) {
  await put(PATH, JSON.stringify(state), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  })
}

/** Read-modify-write helper for server-side appends (public forms, cron). */
export async function updateState(fn: (s: State) => State) {
  const current = (await readState()) ?? seed
  const next = fn(current)
  await writeState(next)
  return next
}

export function passcodeOk(req: Request) {
  const need = process.env.HUB_PASSCODE
  return !need || req.headers.get("x-ucc-passcode") === need
}
