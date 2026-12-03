import "server-only"

// Outbound messages. Each channel is optional and switched on by env vars:
//   SLACK_WEBHOOK_URL            → posts to a Slack channel (incoming webhook)
//   RESEND_API_KEY + NOTIFY_FROM → sends email through Resend
//   NOTIFY_EMAIL_TO              → e-board inbox for internal alerts (comma-separated)
// With nothing configured, callers get a preview back and nothing is sent.

export const channels = () => ({
  slack: Boolean(process.env.SLACK_WEBHOOK_URL),
  email: Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_FROM),
})

export async function slack(text: string) {
  const url = process.env.SLACK_WEBHOOK_URL
  if (!url) return false
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) })
  return r.ok
}

export async function email(to: string | string[], subject: string, text: string) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.NOTIFY_FROM
  const list = (Array.isArray(to) ? to : to.split(",")).map((x) => x.trim()).filter(Boolean)
  if (!key || !from || !list.length) return false
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: list, subject, text }),
  })
  return r.ok
}

export const eboardInbox = () => process.env.NOTIFY_EMAIL_TO ?? ""
export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "")

/** Sends to every configured channel; returns which ones delivered. */
export async function fanout(opts: { slack?: string; eboard?: { subject: string; text: string }; person?: { to: string; subject: string; text: string } }) {
  const delivered: string[] = []
  if (opts.slack && (await slack(opts.slack).catch(() => false))) delivered.push("Slack")
  if (opts.eboard && (await email(eboardInbox(), opts.eboard.subject, opts.eboard.text).catch(() => false))) delivered.push("email")
  if (opts.person && (await email(opts.person.to, opts.person.subject, opts.person.text).catch(() => false)) && !delivered.includes("email"))
    delivered.push("email")
  return delivered
}
