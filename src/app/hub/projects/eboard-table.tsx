import Link from "next/link";
import { FolderOpenIcon } from "lucide-react";
import { Avatar, Pill } from "@/components/brand";
import { Empty, ProfileLink } from "@/components/hub/ui";
import { cn } from "@/lib/utils";
import type { listActiveClients } from "@/lib/clients";
import type { listMembers } from "@/lib/members";
import { fmtShort, toDays } from "./[projectId]/_sow/dates";
import { contactColor, contactDays, HEALTH, plural, type OngoingSummary, type OpenSummary, type Summary } from "./summary";
import { PmPicker, type Candidate } from "./pm-picker";

type Clients = Awaited<ReturnType<typeof listActiveClients>>;
type Members = Awaited<ReturnType<typeof listMembers>>;
type Props = { summaries: Summary[]; clients: Clients; members: Members; today: string };

// The e-board's view: every active project, one row each. The project's name
// stretches over its row, so a click anywhere opens it; late work and the
// progress bar's blocks sit above that and open their own card on the project page

// the columns: project, check-in, late, deliverables, client contact, PM (just a face when narrow)
const TRACKS = "@[40rem]:grid-cols-[minmax(0,1.15fr)_6.75rem_5.5rem_minmax(0,1fr)_5.25rem_1.25rem] @[50rem]:grid-cols-[minmax(0,1.15fr)_6.75rem_5.5rem_minmax(0,1fr)_5.25rem_6.75rem]";
const ROW = `relative grid grid-cols-2 gap-x-3.5 gap-y-3 px-5 py-3.5 transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-secondary/50 @[40rem]:items-center @[40rem]:first:rounded-t-none ${TRACKS}`;
// links that sit above the row's own link
const ABOVE = "relative z-10";

const href = (id: string, query = "") => `/hub/projects/${id}${query}`;

// worst first: stalled, at risk, then a missing check-in, late work, a quiet client
function rank(p: OngoingSummary, today: string) {
    const contact = contactDays(p, today) ?? 0;
    return (p.latest?.status === "stalled" ? 100 : p.latest?.status === "risk" ? 50 : 0)
        + (p.due.state === "late" ? 20 : 0)
        + p.plan.filter((d) => d.late).length * 10
        + p.tasks.filter((t) => t.late).length
        + (contact >= 10 ? 5 : 0);
}

export function EboardTable({ summaries, clients, members, today }: Props) {
    if (summaries.length === 0) return <Empty>No active projects yet.</Empty>;

    const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "Archived client";
    const ongoing = summaries
        .filter((s): s is OngoingSummary => s.status === "ongoing")
        .sort((a, b) => rank(b, today) - rank(a, today));
    const open = summaries.filter((s): s is OpenSummary => s.status === "open");
    const pmHead = <span className="sr-only @[50rem]:not-sr-only">PM</span>;
    // only regular members lead projects; the count is how many active projects each is on
    const candidates: Candidate[] = members
        .filter((m) => m.role === "member")
        .map((m) => ({ id: m.id, name: m.name, load: summaries.filter((s) => s.team.some((t) => t.memberId === m.id)).length }));

    return (
        <div className="reveal">
            {ongoing.length > 0 && (
                <section aria-label="Ongoing projects" className="mb-10">
                    <h2 className="mb-3 text-[15px] font-semibold">Ongoing</h2>
                    <Table head={[<span key="p">Project</span>, <span key="c">Check-in</span>, <span key="l">Late</span>, <span key="d">Deliverables</span>, <span key="cc">Client contact</span>, <span key="pm">{pmHead}</span>]}>
                        {ongoing.map((p) => <OngoingRow key={p.id} p={p} client={clientName(p.clientId)} today={today} />)}
                    </Table>
                </section>
            )}
            {open.length > 0 && (
                <section aria-label="Open projects">
                    <h2 className="mb-3 text-[15px] font-semibold">Open</h2>
                    <Table head={[<span key="p">Project</span>, <span key="s" className="col-span-4">Statement of work</span>, <span key="pm">{pmHead}</span>]}>
                        {open.map((p) => <OpenRow key={p.id} p={p} client={clientName(p.clientId)} candidates={candidates} />)}
                    </Table>
                </section>
            )}
        </div>
    );
}

// the labels show once, in the header; on a narrow screen each cell carries its own
function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
    return (
        <div className="surface @container">
            <div className={`hidden gap-x-3.5 border-b border-black/[0.06] px-5 py-2.5 text-[12px] font-medium text-muted-foreground @[40rem]:grid ${TRACKS}`}>{head}</div>
            <ul className="divide-y divide-black/[0.06]">{children}</ul>
        </div>
    );
}

function Small({ children }: { children: React.ReactNode }) {
    return <span className="mb-0.5 block text-[12px] text-muted-foreground @[40rem]:hidden">{children}</span>;
}

function Under({ children }: { children: React.ReactNode }) {
    return <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">{children}</span>;
}

function Dot() {
    return <span className="size-1.5 rounded-full bg-current" />;
}

// the project's name and client; the name's link covers the whole row
function Named({ id, name, client }: { id: string; name: string; client: string }) {
    return (
        <div className="col-span-2 min-w-0 @[40rem]:col-span-1">
            <Link
                href={href(id)}
                className="text-[14px] leading-snug font-medium tracking-tight underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-[inherit] hover:underline focus-visible:after:ring-2 focus-visible:after:ring-primary"
            >
                {name}
            </Link>
            <div className="truncate text-[12px] text-muted-foreground">{client}</div>
        </div>
    );
}

// the PM's face; the name too when there's room. empty replaces "No PM yet"
function Pm({ pm, empty }: { pm: OngoingSummary["pm"]; empty?: React.ReactNode }) {
    return (
        <div className="min-w-0 text-[13px]">
            <Small>Project manager</Small>
            {pm ? (
                <ProfileLink id={pm.memberId} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Avatar name={pm.name} size={20} className="pointer-events-none" />
                    <span className="@[40rem]:sr-only @[50rem]:not-sr-only">{pm.name}</span>
                </ProfileLink>
            ) : empty ?? (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="size-5 shrink-0 rounded-full border border-dashed border-black/40" />
                    <span className="text-foreground/70 @[40rem]:sr-only @[50rem]:not-sr-only">No PM yet</span>
                </span>
            )}
        </div>
    );
}

function OngoingRow({ p, client, today }: { p: OngoingSummary; client: string; today: string }) {
    const lateDeliverables = p.plan.filter((d) => d.late);
    const lateTasks = p.tasks.filter((t) => t.late);
    const done = p.plan.filter((d) => d.doneOn).length;
    const contact = contactDays(p, today);

    return (
        <li className={ROW}>
            <Named id={p.id} name={p.name} client={client} />

            <div className="min-w-0 text-[13px]">
                <Small>Check-in</Small>
                {p.latest
                    ? <Pill tone={HEALTH[p.latest.status].tone}><Dot />{HEALTH[p.latest.status].label}</Pill>
                    : <Pill><Dot />No check-in yet</Pill>}
                {p.due.state === "late"
                    ? <Link href={href(p.id, "?checkin")} className={cn(ABOVE, "mt-0.5 block text-[12px] text-destructive hover:underline")}>{fmtShort(p.due.weekOf)} not sent</Link>
                    : p.latest && <Under>{fmtShort(p.latest.weekOf)}</Under>}
            </div>

            <div className="min-w-0 text-[13px] leading-snug">
                <Small>Late</Small>
                {/* several late deliverables open the first; its milestone card shows the rest */}
                {lateDeliverables.length > 0 && (
                    <Link href={href(p.id, `?deliverable=${lateDeliverables[0].id}`)} className={cn(ABOVE, "block text-destructive hover:underline")}>
                        {plural(lateDeliverables.length, "deliverable")}
                    </Link>
                )}
                {lateTasks.length > 0 && (
                    <Link href={href(p.id, "?tasks=late#work")} className={cn(ABOVE, "block text-destructive hover:underline")}>
                        {plural(lateTasks.length, "task")}
                    </Link>
                )}
                {!lateDeliverables.length && !lateTasks.length && <span className="text-muted-foreground">None</span>}
            </div>

            <div className="min-w-0 text-[13px]">
                <Small>Deliverables</Small>
                {p.plan.length ? (
                    <>
                        <span className="flex items-center gap-2.5">
                            <span role="group" aria-label={`Deliverables, ${done} of ${p.plan.length} done`} className="flex min-w-0 flex-1 gap-[3px]">
                                {p.plan.map((d, i) => <Chip key={d.id} d={d} i={i} count={p.plan.length} projectId={p.id} today={today} />)}
                            </span>
                            <span className="shrink-0 tabular-nums">{done} of {p.plan.length}</span>
                        </span>
                        <Under>{p.next ? `${p.next.title}, ${fmtShort(p.next.end)}` : "All done"}</Under>
                    </>
                ) : (
                    <span className="text-muted-foreground">None yet</span>
                )}
            </div>

            <div className="min-w-0 text-[13px]">
                <Small>Client contact</Small>
                {p.latest && contact !== null ? (
                    <>
                        <span className={contactColor(contact)}>
                            {contact === 0 ? "Today" : `${plural(contact, "day")} ago`}
                        </span>
                        <Under>{fmtShort(p.latest.lastClientContact)}</Under>
                    </>
                ) : (
                    <span className="text-muted-foreground">Not reported</span>
                )}
            </div>

            <Pm pm={p.pm} />
        </li>
    );
}

// one block per deliverable: done, late, not done. Hover or focus shows a small
// card; cards near either end line up with the bar's edge so they stay on screen
function Chip({ d, i, count, projectId, today }: { d: OngoingSummary["plan"][number]; i: number; count: number; projectId: string; today: string }) {
    const when = d.doneOn ? `Done ${fmtShort(d.doneOn)}`
        : d.late ? `Was due ${fmtShort(d.end)}, ${plural(toDays(today) - toDays(d.end), "day")} late`
        : `Due ${fmtShort(d.end)}`;
    return (
        <Link href={href(projectId, `?deliverable=${d.id}`)} aria-label={`${d.title}, ${when}`} className={cn(ABOVE, "group/chip -my-1.5 flex-1 py-1.5 outline-none")}>
            <span
                className={cn(
                    "block h-1.5 rounded-full transition group-hover/chip:scale-y-[1.6] group-focus-visible/chip:ring-2 group-focus-visible/chip:ring-primary group-focus-visible/chip:ring-offset-1",
                    d.doneOn ? "bg-foreground/75" : d.late ? "bg-destructive" : "bg-black/[0.09]",
                )}
            />
            <span
                aria-hidden
                className={cn(
                    "invisible absolute bottom-full z-40 w-56 pb-1 opacity-0 transition group-hover/chip:visible group-hover/chip:opacity-100 group-focus-visible/chip:visible group-focus-visible/chip:opacity-100",
                    i < 2 ? "left-0" : i >= count - 2 ? "right-0" : "left-1/2 -translate-x-1/2",
                )}
            >
                <span className="block rounded-xl bg-card p-3 text-left shadow-xl ring-1 ring-black/[0.08]">
                    <span className="block text-[14px] leading-snug font-medium text-foreground">{d.title}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                        <FolderOpenIcon className="size-3.5 shrink-0" />{d.milestone}
                    </span>
                    <span className="mt-2.5 block">
                        <Pill tone={d.doneOn ? "success" : d.late ? "danger" : "neutral"}><Dot />{when}</Pill>
                    </span>
                </span>
            </span>
        </Link>
    );
}

function OpenRow({ p, client, candidates }: { p: OpenSummary; client: string; candidates: Candidate[] }) {
    return (
        <li className={ROW}>
            <Named id={p.id} name={p.name} client={client} />
            <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] @[40rem]:col-span-4">
                <Pill tone={p.stage.tone}><Dot />{p.stage.label}</Pill>
                <span className="text-foreground/70">{p.stage.detail}</span>
            </div>
            <Pm pm={p.pm} empty={<PmPicker projectId={p.id} candidates={candidates} labelClassName="@[40rem]:sr-only @[50rem]:not-sr-only" />} />
        </li>
    );
}
