# UCC Platform

The website and internal Hub for the **Union Consulting Collaborative**.

- **Public site** for partners, students and alumni: home, our work, people, partner intake, join, mentor signup, and status tracking by code.
- **Member Hub** (`/hub`) for analysts, PMs and the e-board: Today, the master project tracker, the 2-minute weekly check-in, pipeline, people and KPI scoreboard, training modules, and automations.

The structure follows how UCC already runs: the Constitution's roles, the SOW template (goals → roles → milestones → chain of command → deliverables), the Master Project Tracker columns, and the Winter 2027 Game Plan (weekly check-ins, a 14-day client-contact flag, a mentor on every project, e-board KPIs).

## Run it

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. Use the account menu at the bottom of the Hub sidebar to preview it as an analyst, PM, or e-board member.

## How data works today

`src/lib/store.ts` is a small client store. Components only touch `useApp()` and `actions`, so swapping in a real backend means replacing the action bodies with API calls.

| Mode | When | Behavior |
| --- | --- | --- |
| Local | No env vars | Everything persists in the browser. Great for demos. |
| Shared | `BLOB_READ_WRITE_TOKEN` set | The Hub syncs one private JSON document in Vercel Blob, so the whole club sees the same tracker. Optional `HUB_PASSCODE` gates it. |

Public pages never read Hub data. Forms post to `/api/submit` (append-only), and `/api/track` returns only a request's stage.

## Integrations

All optional, all switched on by env vars (see `.env.example`):

- **Slack**: `SLACK_WEBHOOK_URL` posts check-ins, flags, new requests, and the digest.
- **Email**: `RESEND_API_KEY` + `NOTIFY_FROM` send partner/applicant confirmations and the e-board digest.
- **Cron** (`vercel.json`): Monday digest, Sunday check-in reminder, daily 14-day contact flags. Protected by `CRON_SECRET`.

## Where things live

```
src/app/(site)/        public pages
src/app/hub/           member hub routes
src/app/api/           state, submit, track, notify, cron
src/components/hub/    hub views
src/components/site/   public nav + forms
src/lib/data.ts        domain model + seed data (placeholder people)
src/lib/insights.ts    flags, coverage, digest
src/lib/store.ts       client store + actions
```

> Seed people are placeholders because this repo is public. Load real rosters into storage, not git.
