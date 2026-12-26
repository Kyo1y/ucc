import Link from "next/link";
import { NotebookPenIcon } from "lucide-react";
import { ProfileLink } from "@/components/hub/ui";
import { Avatar, Pill } from "@/components/brand";
import { cn } from "@/lib/utils";
import type { listActiveClients } from "@/lib/clients";
import { addDays, fmtShort, fmtTime, fmtWeekday } from "./[projectId]/_sow/dates";
import { contactColor, contactDays, HEALTH, plural, type OngoingSummary, type OpenSummary, type Summary } from "./summary";
import { MyTask, TeamPopover, UnassignedTask } from "./panel-bits";

type Clients = Awaited<ReturnType<typeof listActiveClients>>;
type Props = { mine: Summary[]; memberId: string; clients: Clients; today: string };

// A PM's or member's own projects, one panel each. Ongoing ones show your tasks
// and the facts you need; open ones are one slim line about the SOW. The name's
// link covers the panel, so a click anywhere opens the project; the things that
// open their own card on the project page sit above it (relative z-10)

const href = (id: string, query = "") => `/hub/projects/${id}${query}`;
const ABOVE = "relative z-10";

export function MyProjects({ mine, memberId, clients, today }: Props) {
    const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "Archived client";
    return (
        <div className="reveal mb-10 flex flex-col gap-4">
            {mine.map((p) => p.status === "ongoing"
                ? <Panel key={p.id} p={p} client={clientName(p.clientId)} memberId={memberId} today={today} />
                : <OpenPanel key={p.id} p={p} client={clientName(p.clientId)} memberId={memberId} />)}
        </div>
    );
}

function Title({ id, name, client }: { id: string; name: string; client: string }) {
    return (
        <>
            <h2 className="text-[17px] leading-snug font-semibold tracking-tight">
                <Link
                    href={href(id)}
                    className="underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-[inherit] hover:underline focus-visible:after:ring-2 focus-visible:after:ring-primary"
                >
                    {name}
                </Link>
            </h2>
            <p className="text-[13px] text-foreground/70">{client}</p>
        </>
    );
}

function Person({ id, name }: { id: string; name: string }) {
    return (
        <ProfileLink id={id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Avatar name={name} size={20} className="pointer-events-none" />
            {name}
        </ProfileLink>
    );
}

// "today", "tomorrow", "Wed, Dec 23"
function dayWord(day: string, today: string) {
    return day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : fmtWeekday(day);
}

function Panel({ p, client, memberId, today }: { p: OngoingSummary; client: string; memberId: string; today: string }) {
    const manages = p.pm?.memberId === memberId;
    const yours = p.tasks.filter((t) => t.assignees.includes(memberId));
    const unassigned = manages ? p.tasks.filter((t) => t.assignees.length === 0) : [];
    const analysts = p.team.filter((m) => m.projectRole === "analyst");
    const done = p.plan.filter((d) => d.doneOn).length;

    const facts: [string, React.ReactNode][] = [
        ["Next meeting", p.nextMeet ? `${p.nextMeet.label}, ${dayWord(p.nextMeet.day, today)} at ${fmtTime(p.nextMeet.time)}` : "Not set"],
        ...(manages ? [
            ["Check-in", <CheckInFact key="c" p={p} />],
            ["Late", <LateFact key="l" p={p} />],
            ["Progress", `${done} of ${plural(p.plan.length, "deliverable")} done${p.next ? `, ${p.next.title} due ${fmtShort(p.next.end)}` : ""}`],
            ["Client contact", <ContactFact key="cc" p={p} today={today} />],
        ] satisfies [string, React.ReactNode][] : [
            ["Next due", p.next ? `${p.next.title}, ${fmtShort(p.next.end)}` : "All done"],
            ["Project manager", p.pm ? <Person id={p.pm.memberId} name={p.pm.name} /> : "No PM yet"],
        ] satisfies [string, React.ReactNode][]),
        ["Analysts", analysts.length
            ? <span className="flex flex-wrap gap-x-4 gap-y-1">{analysts.map((a) => <Person key={a.memberId} id={a.memberId} name={a.name} />)}</span>
            : "Nobody yet"],
    ];

    return (
        <section aria-label={p.name} className="surface relative grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="min-w-0 p-5">
                <Title id={p.id} name={p.name} client={client} />
                {manages && <CheckInBanner p={p} />}
                <h3 className="mt-4 text-[13px] font-medium text-foreground/70">Your tasks</h3>
                {yours.length ? (
                    <ul className="divide-y divide-black/[0.05]">{yours.map((t) => <MyTask key={t.taskNo} task={t} today={today} />)}</ul>
                ) : (
                    <p className="py-2.5 text-[14px] text-muted-foreground">Nothing assigned to you.</p>
                )}
                {unassigned.length > 0 && (
                    <>
                        <h3 className="mt-3 text-[13px] font-medium text-foreground/70">Unassigned tasks</h3>
                        <ul className="divide-y divide-black/[0.05]">
                            {unassigned.map((t) => <UnassignedTask key={t.taskNo} task={t} team={p.team} today={today} />)}
                        </ul>
                    </>
                )}
            </div>
            <div className="min-w-0 border-t border-black/[0.06] p-5 md:border-t-0 md:border-l">
                <dl className="grid grid-cols-[6.75rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px] leading-[1.45]">
                    {facts.map(([k, v]) => (
                        <div key={k} className="contents">
                            <dt className="text-foreground/70">{k}</dt>
                            <dd>{v}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}

// the PM's nudge, worded as on the project page; only while a check-in is owed
function CheckInBanner({ p }: { p: OngoingSummary }) {
    const { due } = p;
    if (due.state !== "due_soon" && due.state !== "due_today" && due.state !== "late") return null;
    const late = due.state === "late";
    const text =
        late ? `The check-in for ${fmtShort(due.weekOf)} is ${plural(due.daysLate, "day")} late. It can still be sent until Monday.`
        : due.state === "due_today" ? "This week's check-in is due today."
        : "This week's check-in is due tomorrow.";
    return (
        <div className={cn("mt-4 flex items-center gap-3 rounded-2xl px-4 py-2.5", late ? "bg-warning/10" : "bg-accent/60")}>
            <NotebookPenIcon className={cn("size-4 shrink-0", late ? "text-warning" : "text-primary")} />
            <p className="min-w-0 flex-1 text-[14px] leading-snug">{text}</p>
            <Link
                href={href(p.id, "?checkin")}
                className={cn(ABOVE, "inline-flex h-8 shrink-0 items-center rounded-full bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90")}
            >
                Write check-in
            </Link>
        </div>
    );
}

// "On track, sent Dec 18", or "Not sent for Dec 18, At risk on Dec 11"
function CheckInFact({ p }: { p: OngoingSummary }) {
    const health = p.latest && HEALTH[p.latest.status];
    if (p.due.state === "late") {
        return (
            <>
                <Link href={href(p.id, "?checkin")} className={cn(ABOVE, "text-destructive hover:underline")}>Not sent for {fmtShort(p.due.weekOf)}</Link>
                {p.latest && health && `, ${health.label} on ${fmtShort(p.latest.weekOf)}`}
            </>
        );
    }
    if (!p.latest || !health) return "None yet";
    return <><span className={health.text}>{health.label}</span>, sent {fmtShort(p.latest.weekOf)}</>;
}

// late work by name, each opening its card on the project page
function LateFact({ p }: { p: OngoingSummary }) {
    const deliverables = p.plan.filter((d) => d.late);
    const tasks = p.tasks.filter((t) => t.late);
    if (!deliverables.length && !tasks.length) return "Nothing";
    const group = (label: string, items: { key: string; title: string; query: string }[]) => items.length > 0 && (
        <span className="mb-2 block last:mb-0">
            <span className="block font-medium">{label}</span>
            {items.map((x) => (
                <Link key={x.key} href={href(p.id, x.query)} className={cn(ABOVE, "block text-destructive hover:underline")}>{x.title}</Link>
            ))}
        </span>
    );
    return (
        <>
            {group("Deliverables", deliverables.map((d) => ({ key: d.id, title: d.title, query: `?deliverable=${d.id}` })))}
            {group("Tasks", tasks.map((t) => ({ key: t.taskNo, title: t.title, query: `?task=${t.taskNo}` })))}
        </>
    );
}

// "12 days ago, Dec 9"
function ContactFact({ p, today }: { p: OngoingSummary; today: string }) {
    const days = contactDays(p, today);
    if (!p.latest || days === null) return "Not reported";
    return <><span className={contactColor(days)}>{days === 0 ? "Today" : `${plural(days, "day")} ago`}</span>, {fmtShort(p.latest.lastClientContact)}</>;
}

// an open project you're on: no tasks yet, so where the SOW is. The PM gets the
// Team button; an analyst sees who leads it
function OpenPanel({ p, client, memberId }: { p: OpenSummary; client: string; memberId: string }) {
    return (
        <section aria-label={p.name} className="surface relative flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 transition hover:bg-secondary/50">
            <div className="min-w-0 flex-1">
                <Title id={p.id} name={p.name} client={client} />
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
                <Pill tone={p.stage.tone}><span className="size-1.5 rounded-full bg-current" />{p.stage.label}</Pill>
                <span className="text-foreground/70">{p.stage.detail}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13px]">
                {p.pm?.memberId === memberId ? (
                    <TeamPopover team={p.team} chain={p.chain} />
                ) : p.pm ? (
                    <><span className="text-muted-foreground">led by</span><Person id={p.pm.memberId} name={p.pm.name} /></>
                ) : (
                    <span className="text-muted-foreground">No lead yet</span>
                )}
            </div>
        </section>
    );
}
