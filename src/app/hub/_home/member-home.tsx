import Link from "next/link";
import { NotebookPenIcon } from "lucide-react";
import { Pill } from "@/components/brand";
import { Empty } from "@/components/hub/ui";
import { cn } from "@/lib/utils";
import { addDays, fmtShort, fmtTime } from "../projects/[projectId]/_sow/dates";
import { plural, type OngoingSummary, type OpenSummary, type Summary } from "../projects/summary";
import { MyTask } from "../projects/panel-bits";
import { Blocks, HealthPill, href, MoreLink, Nudge, Section, WeekList, type WeekItem } from "./bits";

// A PM's or analyst's home: the check-in they owe, their tasks across every project,
// the week ahead and a tile per project. `mine` is the active projects they're on

type Task = OngoingSummary["tasks"][number];
type Props = { mine: Summary[]; tasks: Task[]; viewerId: string; today: string };

// your open tasks on ongoing projects, soonest first (late ones are the soonest), no date
// last. The project's name leads the line under each, since they come from several
export function myTasks(mine: Summary[], viewerId: string): Task[] {
    return mine
        .flatMap((p) => p.status === "ongoing"
            ? p.tasks.filter((t) => t.assignees.includes(viewerId)).map((t) => ({ ...t, place: `${p.name} · ${t.place}` }))
            : [])
        .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
}

export function MemberHome({ mine, tasks, viewerId, today }: Props) {
    if (mine.length === 0) return <Empty>You’re not on a project yet. When you join one, your tasks and dates show up here.</Empty>;

    const ongoing = mine.filter((s): s is OngoingSummary => s.status === "ongoing");
    const leads = ongoing.filter((p) => p.pm?.memberId === viewerId);
    const owed = leads.filter((p) => OWED.includes(p.due.state));
    // ongoing first, as on the projects page
    const tiles = [...mine].sort((a, b) => (a.status === "ongoing" ? 0 : 1) - (b.status === "ongoing" ? 0 : 1));

    return (
        <>
            {owed.length > 0 && (
                <div className="reveal mb-10 flex flex-col gap-3">
                    {owed.map((p) => <CheckInCard key={p.id} p={p} />)}
                </div>
            )}

            <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
                <Section title="Your tasks" aside={tasks.length ? `${tasks.length} open` : undefined}>
                    {tasks.length ? (
                        <ul className="surface divide-y divide-black/[0.05] px-5 py-1">
                            {tasks.map((t) => <MyTask key={`${t.projectId}:${t.taskNo}`} task={t} today={today} />)}
                        </ul>
                    ) : (
                        <Empty>Nothing assigned to you.</Empty>
                    )}
                    {/* tasks nobody has on a project you lead; assigned in its work list */}
                    {leads.map((p) => {
                        const n = p.tasks.filter((t) => t.assignees.length === 0).length;
                        return n > 0 && (
                            <Nudge key={p.id} href={href(p.id, "#work")} action="Assign">
                                <span className="font-medium">{plural(n, "unassigned task")}</span>
                                <span className="text-muted-foreground"> on {p.name}</span>
                            </Nudge>
                        );
                    })}
                </Section>

                <Section title="This week" aside={`${fmtShort(today)} – ${fmtShort(addDays(today, 6))}`}>
                    <WeekList items={week(ongoing, viewerId, today)} empty="Nothing due and no meetings this week." />
                </Section>
            </div>

            <Section title="Your projects" aside={<MoreLink href="/hub/projects">All projects</MoreLink>} className="mt-10">
                <div className="grid gap-3 md:grid-cols-2">
                    {tiles.map((p) => p.status === "ongoing"
                        ? <OngoingTile key={p.id} p={p} viewerId={viewerId} />
                        : <OpenTile key={p.id} p={p} viewerId={viewerId} />)}
                </div>
            </Section>
        </>
    );
}

// a check-in is owed from Thursday (due tomorrow) until it's sent or too late
const OWED: OngoingSummary["due"]["state"][] = ["due_soon", "due_today", "late"];

// the PM's nudge, worded as on the projects page
function CheckInCard({ p }: { p: OngoingSummary }) {
    const { due } = p;
    const late = due.state === "late";
    const text =
        late ? `The check-in for ${fmtShort(due.weekOf)} is ${plural(due.daysLate, "day")} late. It can still be sent until Monday.`
        : due.state === "due_today" ? "Due today by 11:59 PM."
        : "Due tomorrow by 11:59 PM.";

    return (
        <section aria-label={`Check-in for ${p.name}`} className="surface flex flex-wrap items-center gap-4 px-5 py-4">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", late ? "bg-warning/10 text-warning" : "bg-accent text-primary")}>
                <NotebookPenIcon className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-[1_1_16rem]">
                <p className="text-[15px] font-semibold">Weekly check-in for {p.name}</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p>
            </div>
            <Link
                href={href(p.id, "?checkin")}
                className="inline-flex h-10 shrink-0 items-center rounded-full bg-primary px-[18px] text-[14px] font-medium text-primary-foreground transition hover:bg-primary/90"
            >
                Write check-in
            </Link>
        </section>
    );
}

// on your ongoing projects in the next seven days: deliverables due, meetings,
// and for a PM the Friday check-in if it isn't in yet
function week(ongoing: OngoingSummary[], viewerId: string, today: string): WeekItem[] {
    const end = addDays(today, 6);
    const inWeek = (day: string) => day >= today && day <= end;

    return ongoing.flatMap((p) => {
        const deliverables: WeekItem[] = p.plan
            .filter((d) => !d.doneOn && inWeek(d.end))
            .map((d) => {
                const left = p.tasks.filter((t) => t.deliverableId === d.id).length;
                return {
                    key: `d:${d.id}`, day: d.end, title: `${d.title} due`,
                    detail: `${p.name} · ${left ? `${plural(left, "task")} open` : "no open tasks"}`,
                    href: href(p.id, `?deliverable=${d.id}`),
                };
            });
        const meetings: WeekItem[] = p.meetings
            .filter((m) => inWeek(m.day))
            .map((m) => ({ key: `m:${p.id}:${m.label}`, day: m.day, time: m.time, title: `${m.label} meeting, ${fmtTime(m.time)}`, detail: p.name, href: href(p.id) }));
        // a late one already has its card at the top
        const checkIn: WeekItem[] = p.pm?.memberId === viewerId && p.due.state !== "done" && p.due.state !== "late" && inWeek(p.due.weekOf)
            ? [{ key: `c:${p.id}`, day: p.due.weekOf, time: "23:59", title: "Check-in due, 11:59 PM", detail: `${p.name} · you lead it`, href: href(p.id, "?checkin") }]
            : [];
        return [...deliverables, ...meetings, ...checkIn];
    });
}

const TILE = "surface block px-5 py-4 transition hover:shadow-md outline-none focus-visible:ring-2 focus-visible:ring-primary";

function role(p: Summary, viewerId: string) {
    if (p.pm?.memberId === viewerId) return `You lead it · ${plural(p.team.filter((m) => m.projectRole === "analyst").length, "analyst")}`;
    return `Analyst · ${p.pm ? `led by ${p.pm.name}` : "no lead yet"}`;
}

function TileHead({ name, pill }: { name: string; pill: React.ReactNode }) {
    return (
        <span className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-[17px] leading-snug font-semibold tracking-tight">{name}</span>
            <span className="shrink-0">{pill}</span>
        </span>
    );
}

function OngoingTile({ p, viewerId }: { p: OngoingSummary; viewerId: string }) {
    return (
        <Link href={href(p.id)} className={TILE}>
            <TileHead name={p.name} pill={<HealthPill p={p} />} />
            <span className="mt-0.5 block text-[13px] text-muted-foreground">{role(p, viewerId)}</span>
            <span className="mt-4 block"><Blocks p={p} /></span>
            <span className="mt-2.5 block text-[13px]">
                {p.next ? <><span className="text-muted-foreground">Next </span>{p.next.title}, {fmtShort(p.next.end)}</> : p.plan.length ? "All deliverables done" : null}
            </span>
        </Link>
    );
}

// an open project: no work yet, so where its SOW stands
function OpenTile({ p, viewerId }: { p: OpenSummary; viewerId: string }) {
    return (
        <Link href={href(p.id)} className={TILE}>
            <TileHead name={p.name} pill={<Pill tone={p.stage.tone}><span className="size-1.5 rounded-full bg-current" />{p.stage.label}</Pill>} />
            <span className="mt-0.5 block text-[13px] text-muted-foreground">{role(p, viewerId)}</span>
            <span className="mt-4 block text-[13px]">{p.stage.detail}</span>
        </Link>
    );
}
