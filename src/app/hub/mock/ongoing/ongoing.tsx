"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    CalendarClockIcon, CheckIcon, ChevronLeftIcon, EllipsisIcon, FileDownIcon, FileTextIcon, FolderOpenIcon,
    InfoIcon, NotebookPenIcon, TriangleAlertIcon,
} from "lucide-react";
import { Avatar } from "@/components/brand";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { addDays, fmtShort, toDays } from "@/app/hub/projects/[projectId]/_sow/dates";
import { TODAY } from "./data";
import { MockProvider, isActive, isBehind, isCurrent, isLate, useMock } from "./store";
import { Work } from "./work";
import { TaskSheet } from "./task-sheet";
import { CheckInSheet, HealthPill } from "./checkin";
import { DetailsSheet } from "./details-sheet";
import { Dock } from "./dock";
import { Contact } from "./bits";

// The ongoing project, for the PM and e-board. One column, read top to bottom:
//
//   header:  name, health, people, what needs attention
//   stepper: milestones as progress, and which ones the plan shows
//   banner:  the check-in, only when it's due
//   work:    Plan | Tasks | Files | Check-ins
//
// Everything rarely needed (chain of command, documents, contacts) is one
// click away in Project details. Milestones, deliverables and their tasks
// open as cards in the plan's dock; a task from a list, the check-in form
// and details open as panels from the right
export function OngoingMock() {
    return (
        <MockProvider>
            <div className="reveal flex min-h-dvh flex-col gap-px bg-black/[0.06]">
                <Header />
                <CheckInBanner />
                <Work />
            </div>
            {/* outside .reveal: its transform would pin the fixed dock to the page, not the screen */}
            <Dock />
            <DetailsSheet />
            <CheckInSheet />
            <TaskSheet />
            <Keys />
        </MockProvider>
    );
}

// Esc closes the top panel; with none open, the active dock card.
// Tab goes one level up in the active card, and closes it from its milestone.
// Neither acts while typing, so Esc still cancels an edit and Tab moves between fields
function Keys() {
    const { openTaskId, setOpenTaskId, checkInOpen, setCheckInOpen, detailsOpen, setDetailsOpen, view, activeCard, closeCard, upCard } = useMock();
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented) return;
            const t = e.target;
            const typing = t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
            const panel = openTaskId || checkInOpen || detailsOpen;
            const onCards = view === "plan" && !typing && !panel && activeCard;

            if (e.key === "Escape") {
                if (openTaskId) setOpenTaskId(null);
                else if (checkInOpen) setCheckInOpen(false);
                else if (detailsOpen) setDetailsOpen(false);
                else if (onCards) closeCard(activeCard);
            }
            if (e.key === "Tab" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && onCards) {
                e.preventDefault();
                if (!upCard(activeCard)) closeCard(activeCard);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [openTaskId, setOpenTaskId, checkInOpen, setCheckInOpen, detailsOpen, setDetailsOpen, view, activeCard, closeCard, upCard]);
    return null;
}

// ---- header ----

function useWeeks() {
    const { deliverables } = useMock();
    const start = deliverables.map((d) => d.start).sort()[0];
    const end = deliverables.map((d) => d.end).sort().at(-1)!;
    const week = Math.floor((toDays(TODAY) - toDays(start)) / 7) + 1;
    const weeks = Math.ceil((toDays(end) - toDays(start) + 1) / 7);
    return { week, weeks };
}

function Header() {
    const { project, team, tasks, deliverables, showTasks, showDeliverable } = useMock();
    const pm = team.find((m) => m.role === "manager");

    // what to look at first; each is said here once, and nowhere else as a warning
    const behind = deliverables.filter(isBehind);
    const late = tasks.filter(isLate).length;
    const unassigned = tasks.filter((t) => t.status === "ongoing" && t.assignees.length === 0).length;
    const attention = [
        ...behind.map((d) => ({ key: d.id, text: `${d.title} was due ${fmtShort(d.end)}`, go: () => showDeliverable(d.id) })),
        ...(late ? [{ key: "late", text: `${late} task${late > 1 ? "s" : ""} late`, go: () => showTasks({ who: "all", show: "late" }) }] : []),
        ...(unassigned ? [{ key: "none", text: `${unassigned} task${unassigned > 1 ? "s" : ""} with nobody on ${unassigned > 1 ? "them" : "it"}`, go: () => showTasks({ who: "none", show: "open" }) }] : []),
    ];

    return (
        <section aria-label="Project" className="bg-card px-5 pt-4 pb-4">
            <Link href="/hub/projects" className="-ml-1 inline-flex items-center gap-0.5 text-[12px] text-muted-foreground transition hover:text-foreground">
                <ChevronLeftIcon className="size-3.5" /> Projects
            </Link>
            <div className="mt-1 flex flex-wrap items-start gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-[22rem]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em]">{project.name}</h1>
                        <HealthPill />
                    </div>
                    <p className="mt-1 text-[14px] text-muted-foreground">
                        For <ClientCard />
                        {pm && <> · led by <span className="text-foreground/80">{pm.name}</span></>}
                    </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                    <MeetingChip />
                    <TeamStack />
                    <ProjectMenu />
                </div>
            </div>

            {SHOW_STEPPER && <Stepper />}

            {attention.length > 0 && (
                <ul aria-label="Needs attention" className="mt-3 flex flex-wrap gap-1.5">
                    {attention.map((a) => (
                        <li key={a.key}>
                            <button
                                type="button"
                                onClick={a.go}
                                className="inline-flex items-center gap-1.5 rounded-full bg-warning/10 px-2.5 py-1 text-[12px] font-medium text-warning transition hover:bg-warning/20"
                            >
                                <TriangleAlertIcon className="size-3" /> {a.text}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

// the client's name; hovering shows who to contact
function ClientCard() {
    const { client } = useMock();
    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={250}
                className="text-foreground/80 underline decoration-black/15 decoration-dotted underline-offset-4 transition hover:decoration-current"
            >
                {client.name}
            </PopoverTrigger>
            <PopoverContent className="w-72 p-3 text-[13px]">
                <p className="font-medium">{client.name}</p>
                <Contact name={client.contactName} email={client.email} phone={client.phone} />
                {client.secondaryContactName && <Contact name={client.secondaryContactName} email={client.secondaryEmail} />}
            </PopoverContent>
        </Popover>
    );
}

// a meeting today or tomorrow; otherwise nothing. Hovering shows the schedule
function MeetingChip() {
    const { meetings } = useMock();
    const next = [...meetings].sort((a, b) => a.next.localeCompare(b.next))[0];
    if (!next || next.next > addDays(TODAY, 1)) return null;
    const today = next.next === TODAY;

    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={250}
                className={cn(
                    "inline-flex items-center gap-2 rounded-2xl py-1.5 pr-3.5 pl-3 text-left leading-tight transition",
                    today ? "bg-accent text-primary hover:bg-accent/70" : "bg-secondary text-foreground/80 hover:bg-black/[0.07]",
                )}
            >
                <CalendarClockIcon className="size-4 shrink-0" />
                {/* the meeting, then its time under it */}
                <span className="flex flex-col whitespace-nowrap">
                    <span className="text-[13px] font-medium">{next.label} meeting {today ? "today" : "tomorrow"}</span>
                    <span className="text-[12px] tabular-nums opacity-75">{next.time}</span>
                </span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-3 text-[13px]">
                <ul className="flex flex-col gap-2.5">
                    {meetings.map((m) => (
                        <li key={m.label} className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0">
                                <span className="block font-medium">{m.label}</span>
                                <span className="block text-[12px] text-muted-foreground">{m.when} · {m.length}</span>
                            </span>
                            <span className={cn("shrink-0 text-[12px] tabular-nums", m.next === TODAY ? "font-medium text-primary" : "text-muted-foreground")}>
                                {m.next === TODAY ? "Today" : fmtShort(m.next)}
                            </span>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
}

// the team's faces; a click lists them with their load, and a click on one shows their tasks
function TeamStack() {
    const { team, tasks, showTasks, setDetailsOpen } = useMock();
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger aria-label="Team" className="flex rounded-full p-0.5 transition hover:bg-secondary">
                <span className="flex -space-x-2">
                    {team.map((m) => <Avatar key={m.id} name={m.name} size={28} className="ring-2 ring-card" />)}
                </span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72">
                <p className="px-2 pt-1 pb-1.5 text-[12px] font-medium text-muted-foreground">Team · {team.length}</p>
                <ul>
                    {team.map((m) => {
                        const mine = tasks.filter((t) => t.status === "ongoing" && t.assignees.includes(m.id));
                        const late = mine.filter(isLate).length;
                        return (
                            <li key={m.id}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        showTasks({ who: m.id, show: "open" });
                                        setOpen(false);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-secondary"
                                >
                                    <Avatar name={m.name} size={28} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-medium">{m.name}</span>
                                        <span className="block text-[11px] text-muted-foreground">{m.role === "manager" ? "Project manager" : "Analyst"}</span>
                                    </span>
                                    <span className="text-right text-[11px] leading-tight tabular-nums">
                                        <span className="block text-muted-foreground">{mine.length} open</span>
                                        {late > 0 && <span className="block font-medium text-destructive">{late} late</span>}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <div className="mt-1 border-t border-black/[0.06] pt-1">
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false);
                            setDetailsOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                    >
                        <InfoIcon className="size-3.5" /> All project details
                    </button>
                </div>
            </PopoverContent>
        </Popover>
    );
}

// rare, project-level things, out of the way
function ProjectMenu() {
    const { notWired, setDetailsOpen, setCheckInOpen, checkIns, nextWeekOf } = useMock();
    // this week's is in: it can only be added to, from the Check-ins tab
    const sentThisWeek = checkIns.some((c) => c.weekOf === nextWeekOf);
    return (
        <DropdownMenu>
            <DropdownMenuTrigger aria-label="Project actions" className="rounded-full p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                <EllipsisIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => setDetailsOpen(true)}>
                    <InfoIcon /> Project details
                </DropdownMenuItem>
                <DropdownMenuItem disabled={sentThisWeek} onClick={() => setCheckInOpen(true)}>
                    <NotebookPenIcon /> Write check-in
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => notWired("Open the SOW (read-only)")}>
                    <FileTextIcon /> Statement of work
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => notWired("Download the SOW PDF")}>
                    <FileDownIcon /> Download SOW PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => notWired("Open the Drive folder")}>
                    <FolderOpenIcon /> Open Drive folder
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => notWired("Mark the project completed")}>Mark completed…</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={() => notWired("Close (cancel) the project")}>
                    Close project…
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

// ---- stepper ----

// hidden for now: the plan's chart already shows the milestones. Flip to bring it back
const SHOW_STEPPER = false;

// the milestones in order, each a bar of its deliverables: delivered, late,
// now, later. A click opens or closes that milestone's card in the plan's dock
function Stepper() {
    const { milestones, deliverables, cards, toggleCard, setView } = useMock();
    const { week, weeks } = useWeeks();

    return (
        <div className="mt-5 flex items-end gap-4">
            <div aria-label="Milestones" className="-mx-2.5 flex min-w-0 flex-1 gap-1">
                {milestones.map((m, i) => {
                    const own = deliverables.filter((d) => d.milestoneId === m.id);
                    const allDone = own.length > 0 && own.every((d) => d.completedAt);
                    const on = cards.some((c) => c.milestoneId === m.id);
                    const active = own.some(isActive);
                    return (
                        <button
                            key={m.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                                toggleCard(m.id);
                                setView("plan");
                            }}
                            style={{ flexGrow: Math.max(own.length, 1) }}
                            className={cn(
                                "min-w-0 basis-0 rounded-xl px-2.5 pt-2 pb-2.5 text-left transition",
                                on ? "bg-secondary" : "hover:bg-black/[0.03]",
                            )}
                        >
                            <span className="flex items-center gap-1.5 text-[12px] font-medium">
                                {allDone ? (
                                    <CheckIcon className="size-3 shrink-0 text-success" strokeWidth={3} />
                                ) : (
                                    <span className={cn("shrink-0 tabular-nums", active ? "text-primary" : "text-muted-foreground")}>{i + 1}</span>
                                )}
                                <span className={cn("truncate", !on && (allDone || !active) && "text-muted-foreground")}>{m.title}</span>
                            </span>
                            <span className="mt-2 flex h-1.5 gap-0.5">
                                {own.map((d) => (
                                    <span
                                        key={d.id}
                                        title={d.title}
                                        className={cn(
                                            "flex-1 rounded-full",
                                            d.completedAt ? "bg-success/60"
                                            : isBehind(d) ? "bg-warning"
                                            : isCurrent(d) ? "bg-primary/45"
                                            : "bg-black/[0.08]",
                                        )}
                                    />
                                ))}
                            </span>
                        </button>
                    );
                })}
            </div>
            <span className="pb-2.5 text-[12px] whitespace-nowrap text-muted-foreground tabular-nums">
                Week {week} of {weeks}
            </span>
        </div>
    );
}

// ---- check-in banner ----

// only while a check-in is owed: due tomorrow, today, or late
function CheckInBanner() {
    const { due, setCheckInOpen } = useMock();
    if (due.state !== "due_soon" && due.state !== "due_today" && due.state !== "late") return null;
    const late = due.state === "late";
    const text =
        late ? `The check-in for ${fmtShort(due.weekOf)} is ${due.daysLate} day${due.daysLate > 1 ? "s" : ""} late. It can still be sent until Monday.`
        : due.state === "due_today" ? "This week's check-in is due today."
        : "This week's check-in is due tomorrow.";

    return (
        <section aria-label="Check-in" className="bg-card px-5 py-3">
            <div className={cn("flex items-center gap-3 rounded-2xl px-4 py-2.5", late ? "bg-warning/10" : "bg-accent/60")}>
                <NotebookPenIcon className={cn("size-4 shrink-0", late ? "text-warning" : "text-primary")} />
                <p className="min-w-0 flex-1 text-[14px]">{text}</p>
                <button
                    type="button"
                    onClick={() => setCheckInOpen(true)}
                    className="inline-flex h-8 shrink-0 items-center rounded-full bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90"
                >
                    Write check-in
                </button>
            </div>
        </section>
    );
}
