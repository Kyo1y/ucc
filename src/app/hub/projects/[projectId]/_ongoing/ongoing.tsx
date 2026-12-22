"use client";

import { ProfileLink } from "@/components/hub/ui";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
    CalendarClockIcon, ChevronLeftIcon, CircleCheckIcon, EllipsisIcon, FileDownIcon, FileTextIcon, FolderOpenIcon,
    InfoIcon, NotebookPenIcon, TriangleAlertIcon, UserRoundIcon,
} from "lucide-react";
import { Avatar, Pill } from "@/components/brand";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { addDays, fmtShort } from "../_sow/dates";
import { OngoingProvider, useOngoing } from "./store";
import { Work } from "./work";
import { CheckInSheet, HealthPill } from "./checkin";
import { DetailsSheet } from "./details-sheet";
import { Dock } from "./dock";
import { Contact } from "./bits";
import type { OngoingData } from "./data";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { finishProjectAction } from "../../actions/projects/finishProject";
import { errorText } from "../_sow/ui";
import { ConfirmRemoval } from "../_sow/confirm-removal";
import { toast } from "sonner";

// The ongoing project, for the PM and e-board. One column, read top to bottom:
//
//   header:  name, health, people, what needs attention
//   banner:  the check-in, only when it's due
//   work:    Plan | Tasks | Files | Check-ins
//
// Everything rarely needed (chain of command, documents, contacts) is one
// click away in Project details. Milestones, deliverables and tasks open
// as dock cards. Check-ins and project details use side panels.
export function OngoingView(data: OngoingData) {
    return (
        <OngoingProvider data={data}>
            <div data-project-page className="reveal flex min-h-(--hub-viewport-height) flex-col gap-px bg-black/[0.06]">
                <Header />
                <CheckInBanner />
                <Work />
            </div>
            {/* outside .reveal: its transform would pin the fixed dock to the page, not the screen */}
            <Dock />
            <DetailsSheet />
            <CheckInSheet />
            <TaskRemoval />
            <Keys />
        </OngoingProvider>
    );
}

function TaskRemoval() {
    const { removal, setRemoval } = useOngoing();
    return <ConfirmRemoval target={removal} onClose={() => setRemoval(null)} />;
}

// Esc closes the active dock card; Tab goes up one level or closes it.
// Typing and open pickers take precedence over dock shortcuts.
function Keys() {
    const { checkInOpen, detailsOpen, removal, cards, activeCard, closeCard, upCard } = useOngoing();
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented || removal || checkInOpen || detailsOpen) return;
            const t = e.target;
            // The picker owns keyboard navigation while it is open.
            if (t instanceof HTMLElement && t.closest("[data-slot=popover-content], [data-slot=dialog-content]")) return;
            const typing = t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
            const card = cards.find((c) => c.id === activeCard);
            if (typing || !card) return;

            if (e.key === "Escape") closeCard(card.id);
            if (e.key === "Tab" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                if (!upCard(card.id)) closeCard(card.id);
            }
        };
        const onClick = (e: MouseEvent) => {
            if (!activeCard || checkInOpen || detailsOpen || removal || e.defaultPrevented) return;
            const t = e.target;
            if (!(t instanceof Element) || !t.closest("[data-project-page]")) return;
            if (t.closest("button, a, input, textarea, select, label, [role=button], [contenteditable=true]")) return;
            closeCard(activeCard);
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("click", onClick);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("click", onClick);
        };
    }, [checkInOpen, detailsOpen, removal, cards, activeCard, closeCard, upCard]);
    return null;
}

// ---- header ----

function Header() {
    const { project, team, tasks, deliverables, showTasks, showDeliverable, isBehind, isLate, canUpload, completed } = useOngoing();
    const pm = team.find((m) => m.projectRole === "manager");

    // what to look at first; each is said here once, and nowhere else as a warning
    const behind = deliverables.filter(isBehind);
    const late = tasks.filter(isLate).length;
    const unassigned = completed ? 0 : tasks.filter((t) => t.status === "ongoing" && t.assignees.length === 0).length;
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
                        <h1 className="min-w-0 max-w-full wrap-anywhere text-[28px] leading-tight font-semibold tracking-[-0.03em]">{project.name}</h1>
                        {completed ? <Pill tone="neutral"><CircleCheckIcon className="size-3" />Completed</Pill> : <HealthPill />}
                        {!canUpload && <span className="text-[12px] text-muted-foreground">Read only</span>}
                    </div>
                    <p className="mt-1 wrap-anywhere text-[14px] text-muted-foreground">
                        For <ClientCard />
                        {pm && <> · led by <ProfileLink id={pm.memberId} className="text-foreground/80">{pm.name}</ProfileLink></>}
                    </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                    <MeetingChip />
                    <TeamStack />
                    <ProjectMenu />
                </div>
            </div>

            {attention.length > 0 && (
                <ul aria-label="Needs attention" className="mt-3 flex flex-wrap gap-1.5">
                    {attention.map((a) => (
                        <li key={a.key} className="min-w-0 max-w-full">
                            <button
                                type="button"
                                onClick={a.go}
                                className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-warning/10 px-2.5 py-1 text-left text-[12px] font-medium text-warning transition hover:bg-warning/20"
                            >
                                <TriangleAlertIcon className="size-3 shrink-0" /> <span className="min-w-0 wrap-anywhere">{a.text}</span>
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
    const { client } = useOngoing();
    if (!client) return <span>archived client</span>;
    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={250}
                className="max-w-full wrap-anywhere text-left text-foreground/80 underline decoration-black/15 decoration-dotted underline-offset-4 transition hover:decoration-current"
            >
                {client.name}
            </PopoverTrigger>
            <PopoverContent className="w-72 max-w-[calc(100vw-2rem)] wrap-anywhere p-3 text-[13px]">
                <p className="font-medium">{client.name}</p>
                <Contact name={client.contactName} email={client.email} phone={client.phone} />
                {client.secondaryContactName && <Contact name={client.secondaryContactName} email={client.secondaryEmail} phone={client.secondaryPhone} />}
            </PopoverContent>
        </Popover>
    );
}

// a meeting today or tomorrow; otherwise nothing. Hovering shows the schedule
function MeetingChip() {
    const { meetings, today } = useOngoing();
    const next = [...meetings].sort((a, b) => a.next.localeCompare(b.next))[0];
    if (!next || next.next > addDays(today, 1)) return null;
    const meetingToday = next.next === today;

    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={250}
                className={cn(
                    "inline-flex items-center gap-2 rounded-2xl py-1.5 pr-3.5 pl-3 text-left leading-tight transition",
                    meetingToday ? "bg-accent text-primary hover:bg-accent/70" : "bg-secondary text-foreground/80 hover:bg-black/[0.07]",
                )}
            >
                <CalendarClockIcon className="size-4 shrink-0" />
                {/* the meeting, then its time under it */}
                <span className="flex flex-col whitespace-nowrap">
                    <span className="text-[13px] font-medium">{next.label} meeting {meetingToday ? "today" : "tomorrow"}</span>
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
                            <span className={cn("shrink-0 text-[12px] tabular-nums", m.next === today ? "font-medium text-primary" : "text-muted-foreground")}>
                                {m.next === today ? "Today" : fmtShort(m.next)}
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
    const { team, tasks, showTasks, setDetailsOpen, isLate } = useOngoing();
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger aria-label="Team" className="flex rounded-full p-0.5 transition hover:bg-secondary">
                <span className="flex -space-x-2">
                    {team.map((m) => <Avatar key={m.memberId} name={m.name} size={28} className="ring-2 ring-card" />)}
                </span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72">
                <p className="px-2 pt-1 pb-1.5 text-[12px] font-medium text-muted-foreground">Team · {team.length}</p>
                <ul>
                    {team.map((m) => {
                        const mine = tasks.filter((t) => t.status === "ongoing" && t.assignees.includes(m.memberId));
                        const late = mine.filter(isLate).length;
                        return (
                            <li key={m.memberId} className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        showTasks({ who: m.memberId, show: "open" });
                                        setOpen(false);
                                    }}
                                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-secondary"
                                >
                                    <Avatar name={m.name} size={28} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-medium">{m.name}</span>
                                        <span className="block text-[11px] text-muted-foreground">{m.projectRole === "manager" ? "Project manager" : "Analyst"}</span>
                                    </span>
                                    <span className="text-right text-[11px] leading-tight tabular-nums">
                                        <span className="block text-muted-foreground">{mine.length} open</span>
                                        {late > 0 && <span className="block font-medium text-destructive">{late} late</span>}
                                    </span>
                                </button>
                                {/* the row shows their tasks; this opens who they are */}
                                <ProfileLink id={m.memberId} title={`${m.name}'s profile`} className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                                    <UserRoundIcon className="size-3.5" />
                                    <span className="sr-only">{`${m.name}'s profile`}</span>
                                </ProfileLink>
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
    const { project, setDetailsOpen, setCheckInOpen, due, canManage, canViewPdf } = useOngoing();
    const [finishStatus, setFinishStatus] = useState<"closed" | "completed" | null>(null);
    const sentThisWeek = due.state === "done";
    const sowPath = `/hub/projects/${project.id}/sow`;
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger aria-label="Project actions" className="rounded-full p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                    <EllipsisIcon className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onClick={() => setDetailsOpen(true)}>
                        <InfoIcon /> Project details
                    </DropdownMenuItem>
                    {canManage && <DropdownMenuItem disabled={sentThisWeek} onClick={() => setCheckInOpen(true)}>
                        <NotebookPenIcon /> Write check-in
                    </DropdownMenuItem>}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem render={<Link href={sowPath} />}>
                        <FileTextIcon /> Statement of work
                    </DropdownMenuItem>
                    {canViewPdf && <DropdownMenuItem render={<a href={`${sowPath}/pdf`} target="_blank" rel="noreferrer" />}>
                        <FileDownIcon /> Download SOW PDF
                    </DropdownMenuItem>}
                    {project.driveFolderId && <DropdownMenuItem render={<a href={`https://drive.google.com/drive/folders/${project.driveFolderId}`} target="_blank" rel="noreferrer" />}>
                        <FolderOpenIcon /> Open Drive folder
                    </DropdownMenuItem>}
                    {canManage && <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setFinishStatus("completed")}>Mark completed…</DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onClick={() => setFinishStatus("closed")}>Close project…</DropdownMenuItem>
                    </>}
                </DropdownMenuContent>
            </DropdownMenu>
            {finishStatus && <FinishProject status={finishStatus} onClose={() => setFinishStatus(null)} />}
        </>
    );
}

function FinishProject({ status, onClose }: { status: "closed" | "completed"; onClose: () => void }) {
    const { project } = useOngoing();
    const [confirmation, setConfirmation] = useState("");
    const [pending, startTransition] = useTransition();
    const verb = status === "closed" ? "close" : "complete";
    const phrase = `${verb} ${project.name}`;
    return (
        <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
            <DialogContent>
                <DialogTitle>{status === "closed" ? "Close project?" : "Mark project completed?"}</DialogTitle>
                <DialogDescription>This moves the project out of active projects and preserves its data.</DialogDescription>
                <form className="space-y-3" onSubmit={(e) => {
                    e.preventDefault();
                    startTransition(async () => {
                        const result = await finishProjectAction({ projectId: project.id, status, confirmation });
                        if (!result.ok) toast.error(errorText(result.res));
                    });
                }}>
                    <label className="block text-[13px]">Type <strong className="wrap-anywhere">{phrase}</strong> to confirm.
                        <input autoFocus value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="field mt-2 h-10 w-full rounded-lg" aria-label="Confirmation" disabled={pending} />
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={onClose} disabled={pending} className="rounded-full px-3 py-2 text-muted-foreground hover:bg-secondary">Cancel</button>
                        <button type="submit" disabled={pending || confirmation !== phrase} className={cn("rounded-full px-4 py-2 font-medium text-white disabled:opacity-40", status === "closed" ? "bg-destructive" : "bg-primary")}>
                            {pending ? "Saving…" : status === "closed" ? "Close project" : "Mark completed"}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

// ---- check-in banner ----

// only while a check-in is owed: due tomorrow, today, or late
function CheckInBanner() {
    const { due, setCheckInOpen, canManage } = useOngoing();
    if (!canManage || (due.state !== "due_soon" && due.state !== "due_today" && due.state !== "late")) return null;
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
