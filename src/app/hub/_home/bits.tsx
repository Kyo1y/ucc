import Link from "next/link";
import { Pill } from "@/components/brand";
import { Empty } from "@/components/hub/ui";
import { cn } from "@/lib/utils";
import { fmtShort, weekdayIndex } from "../projects/[projectId]/_sow/dates";
import { HEALTH, type OngoingSummary } from "../projects/summary";

// Pieces both home views use. Days are "YYYY-MM-DD", as in summary.ts

export const href = (id: string, query = "") => `/hub/projects/${id}${query}`;

// a heading over a card, with a short fact or link on the right
export function Section({ title, aside, className, children }: {
    title: string; aside?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
    return (
        <section aria-label={title} className={cn("reveal min-w-0", className)}>
            <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 className="text-[15px] font-semibold">{title}</h2>
                {aside && <span className="text-[13px] text-muted-foreground">{aside}</span>}
            </div>
            {children}
        </section>
    );
}

// "All projects", "People" and the like, beside a heading or under a card
export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
    return <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">{children}</Link>;
}

// a grey line under a card that points somewhere: "3 unassigned tasks on X  Assign →"
export function Nudge({ href, action, children }: { href: string; action: string; children: React.ReactNode }) {
    return (
        <Link href={href} className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-secondary px-5 py-3 text-[13px] transition hover:bg-secondary/70">
            <span className="min-w-0">{children}</span>
            <span className="shrink-0 font-medium text-primary">{action} →</span>
        </Link>
    );
}

export type WeekItem = { key: string; day: string; time?: string; title: string; detail: string; href?: string };

const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// the next seven days, one row each, soonest first; the day sits in its own column
export function WeekList({ items, empty }: { items: WeekItem[]; empty: string }) {
    if (items.length === 0) return <Empty>{empty}</Empty>;
    const sorted = [...items].sort((a, b) => `${a.day} ${a.time ?? ""}`.localeCompare(`${b.day} ${b.time ?? ""}`));
    return (
        <ol className="surface divide-y divide-black/[0.06] overflow-hidden">
            {sorted.map((i) => {
                const body = (
                    <>
                        <span className="w-12 shrink-0 text-[12px] leading-tight text-muted-foreground">
                            <span className="block font-medium text-foreground">{WEEKDAY[weekdayIndex(i.day)]}</span>
                            {fmtShort(i.day)}
                        </span>
                        <span className="min-w-0">
                            <span className="block text-[14px] leading-snug font-medium">{i.title}</span>
                            <span className="block truncate text-[12px] text-muted-foreground">{i.detail}</span>
                        </span>
                    </>
                );
                return (
                    <li key={i.key}>
                        {i.href
                            ? <Link href={i.href} className="flex gap-3.5 px-5 py-3.5 transition hover:bg-secondary/50">{body}</Link>
                            : <div className="flex gap-3.5 px-5 py-3.5">{body}</div>}
                    </li>
                );
            })}
        </ol>
    );
}

// the latest check-in's word, or that there's none yet
export function HealthPill({ p }: { p: OngoingSummary }) {
    if (!p.latest) return <Pill><span className="size-1.5 rounded-full bg-current" />No check-in yet</Pill>;
    const h = HEALTH[p.latest.status];
    return <Pill tone={h.tone}><span className="size-1.5 rounded-full bg-current" />{h.label}</Pill>;
}

// one block per deliverable, done ones filled and late ones red, with the count beside it.
// Drawn only: the tile around it is the link
export function Blocks({ p }: { p: OngoingSummary }) {
    if (p.plan.length === 0) return <span className="text-[13px] text-muted-foreground">No deliverables yet</span>;
    const done = p.plan.filter((d) => d.doneOn).length;
    return (
        <span className="flex items-center gap-2.5">
            <span aria-hidden className="flex min-w-0 flex-1 gap-[3px]">
                {p.plan.map((d) => (
                    <span key={d.id} className={cn("h-1.5 flex-1 rounded-full", d.doneOn ? "bg-foreground/75" : d.late ? "bg-destructive" : "bg-secondary")} />
                ))}
            </span>
            <span className="shrink-0 text-[13px] tabular-nums">{done} of {p.plan.length}</span>
        </span>
    );
}
