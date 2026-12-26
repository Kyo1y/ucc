"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn, pageZoom } from "@/lib/utils";
import { addDays, fmtShort, fmtWeekday, toDays, weekdayIndex } from "../_sow/dates";
import type { Milestone, Task } from "./data";
import { useOngoing } from "./store";
import { AddTaskLine, Assignees, ShowDone, TaskRow, sortTasks } from "./bits";

// The plan as one static chart: a row per milestone on one time axis, the
// whole project wide, so nothing moves when something opens. A row's bar is
// the milestone's dates; its dots are all of its tasks on their due days:
// filled when done, red when late, dashed when nobody has it. The line down
// the middle is today. A click on a row opens the milestone as a card in the
// dock at the bottom of the screen (dock.tsx); a click on a dot opens that task there
//
//           Oct 26    Nov 9    Nov 23    Dec 7    Today    Dec 28
//   1 Discovery
//   [══●═══●═══]
//               2 Research
//               [═══●═══════●═]
//                                  4 Build
//                                  [══●══●═│═○══○════]

type Scale = { x: (day: string) => number; mondays: string[]; days: number };

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const pct = (n: number) => `${n * 100}%`;

// the whole project, including today and dated milestone tasks
function useScale(): Scale {
    const { deliverables, tasks, today } = useOngoing();
    const dated = tasks.filter((t) => t.milestoneId && t.deadline).map((t) => t.deadline!);
    const days = [...deliverables.flatMap((d) => [d.start, d.end]), ...dated, today].sort();
    const start = addDays(days[0], -2);
    const end = addDays(days.at(-1)!, 3);
    const span = toDays(end) - toDays(start);

    const mondays: string[] = [];
    // Keep the weekly labels legible even for projects with dates far apart.
    const weeksPerTick = Math.max(1, Math.ceil(span / 7 / 60));
    for (let d = addDays(start, (7 - weekdayIndex(start)) % 7); d <= end; d = addDays(d, 7 * weeksPerTick)) mondays.push(d);
    return { x: (day) => (toDays(day) - toDays(start)) / span, mondays, days: span };
}

// the narrowest a week may get; below that the chart scrolls sideways
// instead (a phone shows about six weeks), so dates and dots stay apart
const MIN_WEEK_PX = 56;

export function PlanView() {
    const { milestones } = useOngoing();
    const scale = useScale();
    const scroller = useRef<HTMLDivElement>(null);
    const fadeLeft = useRef<HTMLDivElement>(null);
    const fadeRight = useRef<HTMLDivElement>(null);

    // when the chart is wider than the screen, it opens with today's line in
    // the middle; and again whenever its width changes (a phone turned, a
    // window resized), since the old position means nothing at the new width.
    // The edge fades follow the scroll: each shows while there's more that way.
    // Set straight on the elements, so scrolling doesn't re-render the chart
    useLayoutEffect(() => {
        const box = scroller.current;
        if (!box) return;
        const edges = () => {
            fadeLeft.current?.style.setProperty("opacity", box.scrollLeft > 1 ? "1" : "0");
            fadeRight.current?.style.setProperty("opacity", box.scrollLeft + box.clientWidth < box.scrollWidth - 1 ? "1" : "0");
        };
        const center = () => {
            const today = box.querySelector<HTMLElement>("[data-today]");
            if (today && box.scrollWidth > box.clientWidth) {
                box.scrollLeft += (today.getBoundingClientRect().left - box.getBoundingClientRect().left) / pageZoom() - box.clientWidth / 2;
            }
            edges();
        };
        center();
        let width = box.clientWidth;
        const watch = new ResizeObserver(() => {
            if (box.clientWidth === width) return;
            width = box.clientWidth;
            center();
        });
        watch.observe(box);
        box.addEventListener("scroll", edges, { passive: true });
        return () => {
            watch.disconnect();
            box.removeEventListener("scroll", edges);
        };
    }, []);

    return (
        <div className="flex flex-col gap-8">
            {/* edge to edge of the work area (its p-5), so a scrolled chart runs to the screen's sides */}
            <div className="relative -mx-5">
                <div ref={scroller} className="overflow-x-auto px-5">
                    <div className="relative" style={{ minWidth: Math.max(1, scale.mondays.length) * MIN_WEEK_PX }}>
                        <Axis scale={scale} />
                        <div className="relative">
                            <Gridlines scale={scale} />
                            <div className="relative flex flex-col">
                                {milestones.map((m, i) => <Row key={m.id} m={m} number={i + 1} scale={scale} />)}
                            </div>
                        </div>
                    </div>
                </div>
                <EdgeStrip ref={fadeLeft} side="left" />
                <EdgeStrip ref={fadeRight} side="right" />
            </div>
            <ProjectWide />
        </div>
    );
}

// The chart's 20px side strips, over its padding and fixed to the screen's
// edges. On a touch screen a swipe that starts here only moves the page up
// and down, so scrolling down with a thumb by the edge doesn't catch on the
// chart (and a tap here does nothing). The fade says there's more this way;
// the chart sets its opacity as it scrolls. A mouse goes straight through
function EdgeStrip({ side, ref }: { side: "left" | "right"; ref: React.Ref<HTMLDivElement> }) {
    return (
        <div
            ref={ref}
            aria-hidden
            className={cn(
                "pointer-events-none absolute inset-y-0 z-20 w-5 touch-pan-y opacity-0 transition-opacity duration-200 pointer-coarse:pointer-events-auto",
                side === "left" ? "left-0 bg-linear-to-r" : "right-0 bg-linear-to-l",
                "from-card to-transparent",
            )}
        />
    );
}

// week starts along the top, each under the project week it begins
// (counted like the header's "Week n of m"; this week's in garnet), and where today is
function Axis({ scale }: { scale: Scale }) {
    const { deliverables, today } = useOngoing();
    const start = deliverables.map((d) => d.start).sort()[0] ?? today;
    const weekOf = (day: string) => Math.floor((toDays(day) - toDays(start)) / 7) + 1;
    const thisMonday = scale.mondays.filter((d) => d <= today).at(-1);

    return (
        <div className="relative h-11">
            {scale.mondays.map((d) => (
                <span key={d} className="absolute top-0 flex -translate-x-1/2 flex-col items-center text-[11px] whitespace-nowrap text-muted-foreground tabular-nums" style={{ left: pct(scale.x(d)) }}>
                    <span className={cn("text-[10px] font-semibold", d === thisMonday ? "text-primary" : "text-foreground/45")}>{d >= start ? weekOf(d) : ""}</span>
                    <span className="mt-0.5">{fmtShort(d)}</span>
                </span>
            ))}
            <span
                className="absolute top-[1.125rem] z-10 -translate-x-1/2 rounded-full bg-primary px-1.5 py-px text-[10px] font-semibold text-primary-foreground"
                style={{ left: pct(scale.x(today) + 0.5 * dayWidth(scale)) }}
            >
                Today
            </span>
        </div>
    );
}

const dayWidth = (scale: Scale) => 1 / scale.days;

// faint week lines and today's line, behind the rows
function Gridlines({ scale }: { scale: Scale }) {
    const { today } = useOngoing();
    return (
        <div aria-hidden className="pointer-events-none absolute inset-0">
            {scale.mondays.map((d) => (
                <span key={d} className="absolute inset-y-0 w-px bg-black/[0.045]" style={{ left: pct(scale.x(d)) }} />
            ))}
            <span data-today className="absolute inset-y-0 w-px bg-primary/50" style={{ left: pct(scale.x(today) + 0.5 * dayWidth(scale)) }} />
        </div>
    );
}

// ---- milestones ----

const BAR = {
    done: "bg-success/15",
    behind: "bg-warning/15 ring-1 ring-warning/30 ring-inset",
    now: "bg-primary/[0.09]",
    later: "bg-black/[0.05]",
};

// one milestone: its name over the start of its bar, its tasks as dots.
// A click anywhere but a dot opens or closes its card
function Row({ m, number, scale }: { m: Milestone; number: number; scale: Scale }) {
    const { deliverables, tasks, cards, toggleCard, isBehind, isCurrent } = useOngoing();
    const own = deliverables.filter((d) => d.milestoneId === m.id);
    const mine = tasks.filter((t) => t.milestoneId === m.id && t.status !== "cancelled");
    const delivered = own.filter((d) => d.completedAt).length;
    const allDone = own.length > 0 && delivered === own.length;
    const tone = allDone ? "done" : own.some(isBehind) ? "behind" : own.some(isCurrent) ? "now" : "later";
    const open = cards.some((c) => c.kind === "milestone" && c.id === m.id);

    const start = own.map((d) => d.start).sort()[0];
    const end = own.map((d) => d.end).sort().at(-1);
    const l = start ? clamp(scale.x(start)) : 0;
    const r = end ? clamp(scale.x(addDays(end, 1))) : 0;
    // late in the project, the name hangs from the bar's end so it stays on screen
    const nameAtEnd = l > 0.7;
    // one piece of bar per deliverable, in start order, colored by its own state,
    // so only a late one is orange. One that overlaps the next stops where the
    // next starts; pieces that touch meet at a thin square cut, and a gap
    // between deliverables stays empty. Only drawn: the row stays one button
    const pieces = [...own]
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((d, i, all) => {
            const next = all[i + 1];
            const stop = next && next.start < addDays(d.end, 1) ? next.start : addDays(d.end, 1);
            const tone: keyof typeof BAR = d.completedAt ? "done" : isBehind(d) ? "behind" : isCurrent(d) ? "now" : "later";
            return { id: d.id, from: d.start, stop, tone };
        })
        .filter((piece) => piece.stop > piece.from);

    return (
        <div className={cn("group relative h-[3.25rem] rounded-xl transition", open ? "bg-primary/[0.05]" : "hover:bg-black/[0.025]")}>
            {/* the whole row is the button; the dots sit above it */}
            <button
                type="button"
                onClick={() => toggleCard(m.id)}
                aria-expanded={open}
                aria-label={`${open ? "Close" : "Open"} ${m.title}`}
                className="absolute inset-0 rounded-xl"
            />
            <span
                className="pointer-events-none absolute top-1 flex min-w-0 items-baseline gap-1.5 overflow-hidden px-1 whitespace-nowrap"
                style={nameAtEnd ? { right: pct(1 - r), maxWidth: pct(r) } : { left: pct(l), maxWidth: pct(1 - l) }}
            >
                {allDone ? (
                    <CheckIcon className="size-3 self-center text-success" strokeWidth={3} />
                ) : (
                    <span className={cn("text-[12px] font-semibold tabular-nums", tone === "now" || tone === "behind" ? "text-primary" : "text-muted-foreground")}>{number}</span>
                )}
                <span className={cn("min-w-0 truncate text-[13px] font-semibold", allDone && "text-muted-foreground")}>{m.title}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                    {allDone ? `${own.length} delivered` : `${delivered} of ${own.length} delivered`}
                </span>
            </span>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8">
                {pieces.map((piece, i) => {
                    const joinsPrev = pieces[i - 1]?.stop === piece.from;
                    const joinsNext = pieces[i + 1]?.from === piece.stop;
                    const from = clamp(scale.x(piece.from));
                    const stop = clamp(scale.x(piece.stop));
                    // a 3px cut where two pieces meet, half taken from each
                    return (
                        <span
                            key={piece.id}
                            className={cn(
                                "absolute top-1/2 h-6 -translate-y-1/2 transition group-hover:brightness-95",
                                BAR[piece.tone],
                                !joinsPrev && "rounded-l-full",
                                !joinsNext && "rounded-r-full",
                                open && "ring-2 ring-primary/25 ring-inset",
                            )}
                            style={{
                                left: `calc(${pct(from)} + ${joinsPrev ? 1.5 : 0}px)`,
                                width: `calc(${pct(stop - from)} - ${(joinsPrev ? 1.5 : 0) + (joinsNext ? 1.5 : 0)}px)`,
                            }}
                        />
                    );
                })}
                <Dots tasks={mine} scale={scale} />
            </div>
        </div>
    );
}

// tasks with a due day, one dot per day (a number when several share it)
function Dots({ tasks, scale }: { tasks: Task[]; scale: Scale }) {
    const byDay = new Map<string, Task[]>();
    for (const t of tasks) if (t.deadline) byDay.set(t.deadline, [...(byDay.get(t.deadline) ?? []), t]);
    const half = 0.5 * dayWidth(scale);
    return (
        <>
            {[...byDay].map(([day, group]) => (
                <Dot key={day} day={day} group={sortTasks(group)} x={clamp(scale.x(day) + half)} />
            ))}
        </>
    );
}

function Dot({ day, group, x }: { day: string; group: Task[]; x: number }) {
    const { openInCard, isLate } = useOngoing();
    const [open, setOpen] = useState(false);
    // after a task opens from here, hover doesn't reopen the list until the
    // pointer has left the dot (a tap counts as hovering until then)
    const quiet = useRef(false);
    const done = group.every((t) => t.status === "completed");
    const late = group.some(isLate);
    const nobody = group.some((t) => t.status === "ongoing" && t.assignees.length === 0);
    const openTask = (t: Task) => {
        quiet.current = true;
        setOpen(false);
        if (t.milestoneId) openInCard(t.milestoneId, t.deliverableId, t.id);
    };

    return (
        <Popover open={open} onOpenChange={(next) => (!next || !quiet.current) && setOpen(next)}>
            <PopoverTrigger
                openOnHover
                delay={80}
                onClick={() => group.length === 1 && openTask(group[0])}
                onPointerLeave={() => (quiet.current = false)}
                aria-label={group.map((t) => t.title).join(", ")}
                className={cn(
                    // the dot is 18px; before: makes what a finger can hit 36px around it
                    "pointer-events-auto absolute top-1/2 z-10 flex size-[18px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[10px] font-bold transition hover:scale-125 before:absolute before:-inset-[9px] before:rounded-full before:content-['']",
                    done ? "bg-primary text-primary-foreground"
                    : late ? "bg-destructive text-white"
                    : cn("border-[1.5px] bg-card text-foreground/70", nobody ? "border-dashed border-warning" : "border-foreground/40"),
                )}
                style={{ left: pct(x) }}
            >
                {group.length > 1 ? group.length : done ? <CheckIcon className="size-2.5" strokeWidth={3.5} /> : null}
            </PopoverTrigger>
            <PopoverContent side="top" align="center" className="w-72">
                <p className={cn("px-2 pt-0.5 pb-1 text-[11px] font-medium", late ? "text-destructive" : "text-muted-foreground")}>
                    {late ? "Late · was due " : "Due "}{fmtWeekday(day)}
                </p>
                {group.map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => openTask(t)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] transition hover:bg-secondary"
                    >
                        <span className={cn("size-2 shrink-0 rounded-full", t.status === "completed" ? "bg-primary" : isLate(t) ? "bg-destructive" : "ring-1 ring-foreground/40")} />
                        <span className={cn("min-w-0 flex-1 truncate", t.status === "completed" && "text-muted-foreground line-through decoration-black/25")}>{t.title}</span>
                        <Assignees ids={t.assignees} size={18} />
                    </button>
                ))}
            </PopoverContent>
        </Popover>
    );
}

// ---- project-wide ----

// tasks that belong to no milestone: weekly updates, feedback forms
function ProjectWide() {
    const { tasks } = useOngoing();
    const [showDone, setShowDone] = useState(false);
    const general = sortTasks(tasks.filter((t) => !t.milestoneId));
    const open = general.filter((t) => t.status === "ongoing");
    const finished = general.filter((t) => t.status !== "ongoing");

    return (
        <section aria-label="Project-wide">
            <div className="flex items-baseline gap-2.5 px-2 pb-1">
                <h2 className="text-[14px] font-semibold">Project-wide</h2>
                <span className="text-[12px] text-muted-foreground">Not tied to a deliverable</span>
            </div>
            <ul>
                {open.map((t) => <TaskRow key={t.id} task={t} />)}
                {showDone && finished.map((t) => <TaskRow key={t.id} task={t} />)}
            </ul>
            <ShowDone count={finished.length} open={showDone} onToggle={() => setShowDone((v) => !v)} />
            <AddTaskLine />
        </section>
    );
}
