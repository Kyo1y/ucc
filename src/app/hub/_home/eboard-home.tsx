import Link from "next/link";
import { AlertTriangleIcon, FolderKanbanIcon, FolderOpenIcon, NotebookPenIcon } from "lucide-react";
import { Pill } from "@/components/brand";
import { Empty } from "@/components/hub/ui";
import { cn } from "@/lib/utils";
import { fridayOnOrAfter } from "@/domain/checkIns";
import { addDays, fmtShort, toDays } from "../projects/[projectId]/_sow/dates";
import { contactDays, plural, type OngoingSummary, type OpenSummary, type Summary } from "../projects/summary";
import { HealthPill, href, MoreLink, Nudge, Section, WeekList, type WeekItem } from "./bits";

// The e-board's home: four counts across the club, what needs a look (worst first),
// SOWs they sign, what's due this week. E-board members get only this view

type Props = { summaries: Summary[]; viewerId: string; invited: number; today: string };

export function EboardHome({ summaries, viewerId, invited, today }: Props) {
    const ongoing = summaries.filter((s): s is OngoingSummary => s.status === "ongoing");
    const open = summaries.filter((s): s is OpenSummary => s.status === "open");

    return (
        <>
            <Counts ongoing={ongoing} open={open} today={today} />
            <NeedsAttention ongoing={ongoing} open={open} today={today} />
            <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
                <WaitingOnYou open={open} viewerId={viewerId} />
                <Section title="Due this week" aside={`${fmtShort(today)} – ${fmtShort(addDays(today, 6))}`}>
                    <WeekList items={dueThisWeek(ongoing, today)} empty="No deliverables due this week." />
                    {invited > 0 && (
                        <Nudge href="/hub/people" action="People">
                            <span className="font-medium">{plural(invited, "invited member")}</span>
                            <span className="text-muted-foreground"> {invited === 1 ? "hasn't" : "haven't"} signed in yet</span>
                        </Nudge>
                    )}
                </Section>
            </div>
        </>
    );
}

// ---- counts ----

type Count = { label: string; icon: React.ComponentType<{ className?: string }>; value: string; note: string; danger?: boolean };

function Counts({ ongoing, open, today }: { ongoing: OngoingSummary[]; open: OpenSummary[]; today: string }) {
    const health = (s: string | undefined) => ongoing.filter((p) => p.latest?.status === s).length;
    const split = [
        [health("good"), "on track"], [health("risk"), "at risk"], [health("stalled"), "stalled"], [health(undefined), "no check-in yet"],
    ].filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(" · ");

    // the last Friday that's over: today's isn't late until midnight
    const friday = fridayOnOrAfter(addDays(today, -7));
    const owed = ongoing.filter((p) => fridayOnOrAfter(p.checkInStart) <= friday);
    const sent = owed.filter((p) => p.checkInWeeks.includes(friday)).length;

    const lateDeliverables = ongoing.reduce((n, p) => n + p.plan.filter((d) => d.late).length, 0);
    const lateTasks = ongoing.reduce((n, p) => n + p.tasks.filter((t) => t.late).length, 0);
    const noPm = open.filter((p) => !p.pm).length;

    const counts: Count[] = [
        { label: "Ongoing", icon: FolderKanbanIcon, value: String(ongoing.length), note: split || "None right now" },
        owed.length
            ? { label: "Check-ins", icon: NotebookPenIcon, value: `${sent} of ${owed.length}`, note: `sent for ${fmtShort(friday)}`, danger: sent < owed.length }
            : { label: "Check-ins", icon: NotebookPenIcon, value: "0", note: `none owed for ${fmtShort(friday)}` },
        { label: "Late", icon: AlertTriangleIcon, value: String(lateDeliverables), note: `${lateDeliverables === 1 ? "deliverable" : "deliverables"}, ${plural(lateTasks, "task")}`, danger: lateDeliverables > 0 },
        { label: "Open", icon: FolderOpenIcon, value: String(open.length), note: open.length ? (noPm ? `${noPm} without a PM` : "All have a PM") : "None waiting" },
    ];

    return (
        <dl aria-label="Counts" className="reveal mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {counts.map((c) => (
                <div key={c.label} className="surface relative flex flex-col px-5 pt-4 pb-5 transition hover:shadow-md">
                    <div className="flex items-center justify-between gap-2">
                        {/* the projects table has every one of these facts */}
                        <dt className="text-[13px] text-muted-foreground">
                            <Link href="/hub/projects" className="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-primary">{c.label}</Link>
                        </dt>
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                            <c.icon className="size-3.5" />
                        </span>
                    </div>
                    <dd className={cn("mt-1 text-[34px] leading-none font-semibold tracking-[-0.03em] tabular-nums", c.danger && "text-destructive")}>{c.value}</dd>
                    <dd className="mt-2 text-[13px] text-muted-foreground">{c.note}</dd>
                </div>
            ))}
        </dl>
    );
}

// ---- needs attention ----

type Issue = { text: string; tone: "danger" | "warning" | "plain"; query: string };

const TONE_TEXT = { danger: "text-destructive", warning: "text-warning", plain: "text-foreground" };

// what's wrong with an ongoing project, worst first; each opens its card on the project page
function ongoingIssues(p: OngoingSummary, today: string): Issue[] {
    const issues: Issue[] = [];
    if (p.due.state === "late") issues.push({ text: `Check-in for ${fmtShort(p.due.weekOf)} not sent`, tone: "danger", query: "?checkin" });
    for (const d of p.plan.filter((x) => x.late)) {
        issues.push({ text: `${d.title} ${plural(toDays(today) - toDays(d.end), "day")} late`, tone: "danger", query: `?deliverable=${d.id}` });
    }
    const lateTasks = p.tasks.filter((t) => t.late).length;
    if (lateTasks) issues.push({ text: `${plural(lateTasks, "task")} late`, tone: "warning", query: "?tasks=late#work" });
    const contact = contactDays(p, today);
    if (contact !== null && contact >= 10) issues.push({ text: `No client contact for ${contact} days`, tone: contact >= 14 ? "danger" : "warning", query: "" });
    // a worrying check-in with nothing else to point at still gets a row
    if (!issues.length && p.latest && p.latest.status !== "good") {
        issues.push({ text: `Marked ${p.latest.status === "stalled" ? "stalled" : "at risk"} on ${fmtShort(p.latest.weekOf)}`, tone: p.latest.status === "stalled" ? "danger" : "warning", query: "?checkin" });
    }
    return issues;
}

type Row = { id: string; name: string; lead: string; pill: React.ReactNode; issues: Issue[]; score: number; href: string };

function NeedsAttention({ ongoing, open, today }: { ongoing: OngoingSummary[]; open: OpenSummary[]; today: string }) {
    const lead = (pm: { name: string } | null) => (pm ? `led by ${pm.name}` : "No lead yet");
    const rows: Row[] = [
        ...ongoing.map((p) => {
            const issues = ongoingIssues(p, today);
            const score = (p.latest?.status === "stalled" ? 100 : p.latest?.status === "risk" ? 50 : 0)
                + issues.filter((i) => i.tone === "danger").length * 20
                + issues.filter((i) => i.tone === "warning").length * 5;
            return { id: p.id, name: p.name, lead: lead(p.pm), pill: <HealthPill p={p} />, issues, score, href: href(p.id, issues[0]?.query) };
        }),
        // an open project can't start its SOW without a PM; they're picked on the projects page
        ...open.filter((p) => !p.pm).map((p) => ({
            id: p.id, name: p.name, lead: lead(null),
            pill: <Pill tone="accent"><span className="size-1.5 rounded-full bg-current" />Open</Pill>,
            issues: [{ text: "Needs a PM", tone: "plain" as const, query: "" }], score: 15, href: "/hub/projects",
        })),
    ].filter((r) => r.issues.length).sort((a, b) => b.score - a.score);

    return (
        <Section title="Needs attention" aside={<MoreLink href="/hub/projects">All projects</MoreLink>} className="mb-10">
            {rows.length ? (
                <ul className="surface divide-y divide-black/[0.06] overflow-hidden">
                    {rows.map((r) => (
                        <li key={r.id}>
                            <Link href={r.href} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition hover:bg-secondary/50">
                                <span className="min-w-0 flex-[1_1_12rem]">
                                    <span className="block truncate text-[14px] leading-snug font-medium">{r.name}</span>
                                    <span className="block truncate text-[12px] text-muted-foreground">{r.lead}</span>
                                </span>
                                <span className="shrink-0">{r.pill}</span>
                                <span className="min-w-0 flex-[1_1_15rem] text-[13px]">
                                    <span className={TONE_TEXT[r.issues[0].tone]}>{r.issues[0].text}</span>
                                    {r.issues.length > 1 && <span className="text-muted-foreground"> +{r.issues.length - 1} more</span>}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <Empty>Nothing needs attention right now.</Empty>
            )}
        </Section>
    );
}

// ---- waiting on you ----

// "Executive director" -> "executive director"; "G/A director" keeps its capitals
const lower = (label: string) => (label.startsWith("G/A") ? label : label[0].toLowerCase() + label.slice(1));

// SOWs the viewer signs as executive director, executive manager or G/A director,
// until the signed copy is uploaded
function WaitingOnYou({ open, viewerId }: { open: OpenSummary[]; viewerId: string }) {
    const mine = open
        .map((p) => ({ p, roles: p.chain.filter((c) => c.id === viewerId).map((c) => lower(c.label)) }))
        .filter(({ p, roles }) => roles.length && !p.signed);

    return (
        <Section title="Waiting on you" aside={mine.length ? plural(mine.length, "SOW") : undefined}>
            {mine.length ? (
                <ul className="surface divide-y divide-black/[0.06] overflow-hidden">
                    {mine.map(({ p, roles }) => (
                        <li key={p.id}>
                            <Link href={href(p.id)} className="block px-5 py-3.5 transition hover:bg-secondary/50">
                                <span className="flex items-center justify-between gap-3">
                                    <span className="min-w-0 truncate text-[14px] leading-snug font-medium">{p.name}</span>
                                    <Pill tone={p.stage.tone}>{p.stage.label}</Pill>
                                </span>
                                <span className="mt-0.5 block text-[12px] text-muted-foreground">
                                    You sign as {roles.join(" and ")} · {p.stage.detail}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <Empty>No SOWs waiting on you.</Empty>
            )}
        </Section>
    );
}

// ---- due this week ----

// deliverables not done yet, due today through six days out, across every ongoing project
function dueThisWeek(ongoing: OngoingSummary[], today: string): WeekItem[] {
    const end = addDays(today, 6);
    return ongoing.flatMap((p) => p.plan
        .filter((d) => !d.doneOn && d.end >= today && d.end <= end)
        .map((d) => {
            const left = p.tasks.filter((t) => t.deliverableId === d.id).length;
            return {
                key: d.id,
                day: d.end,
                title: d.title,
                detail: `${p.name} · ${left ? `${plural(left, "task")} open` : "no open tasks"}`,
                href: href(p.id, `?deliverable=${d.id}`),
            };
        }));
}
