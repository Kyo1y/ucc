"use client";

import { ProfileLink } from "@/components/hub/ui";
import { PlusIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { nyDay } from "@/domain/checkIns";
import { addDays, fmtShort } from "../_sow/dates";
import type { ProjectFile, Task } from "./data";
import { useOngoing, type TaskFilter } from "./store";
import { FileIcon, Segmented, TaskRow, sortTasks } from "./bits";
import { CheckInsView } from "./checkin";
import { PlanView } from "./plan";
import { AddFile } from "./file-add";

// The work area: one switch, four ways into the same project.
//   Plan:      the milestones on a time axis; they open as cards in the dock
//   Tasks:     every task in one list, by person and due date
//   Files:     everything uploaded or linked, and what it's attached to
//   Check-ins: the PM's weekly reports, and the weeks without one
export function Work() {
    const { project, view, setView, tasks, files, due, cards, openNewTask, canManage, canUpload } = useOngoing();
    const openCount = tasks.filter((t) => t.status === "ongoing").length;
    const owed = due.state === "due_soon" || due.state === "due_today" || due.state === "late";
    const sticky = view !== "plan";

    return (
        <section id="work" aria-label="Work" className="min-w-0 flex-1 scroll-mt-14 bg-card p-5 pb-24 lg:scroll-mt-0">
            {/* scroll-mt-14: scrolled to (store's showTasks), the section stops under the hub's top bar below lg */}
            {/* the tabs stay in reach while a long list scrolls; the plan is short and keeps the room.
                top-14 below lg: under the hub's top bar (components/hub/shell.tsx).
                A subtle line marks where the bar ends */}
            <div
                className={cn(
                    "flex flex-wrap items-center gap-3",
                    sticky ? "sticky top-14 z-20 -mx-5 -mt-5 mb-2 border-b border-black/[0.08] bg-card/90 px-5 pt-5 pb-3 backdrop-blur transition-colors lg:top-0" : "mb-5",
                )}
            >
                {/* tighter tabs on phones, so they and the action fit on one row */}
                <Segmented
                    value={view}
                    onChange={setView}
                    className="max-sm:[&>button]:px-2"
                    options={[
                        { value: "plan", label: "Plan" },
                        { value: "tasks", label: <>Tasks <Count n={openCount} /></> },
                        { value: "files", label: <>Files <Count n={files.length} /></> },
                        { value: "checkins", label: <>Check-ins {owed && <span className="size-1.5 rounded-full bg-primary" />}</> },
                    ]}
                />
                <div className="ml-auto flex items-center gap-2">
                    {view === "files" && canUpload && (
                        <AddFile target={{ projectId: project.id, scope: "project" }} className="h-8 rounded-full px-3 font-medium text-primary ring-0 hover:bg-accent max-sm:w-8 max-sm:justify-center max-sm:bg-accent max-sm:px-0 max-sm:[&>span]:sr-only" />
                    )}
                    {(view === "plan" || view === "tasks") && canManage && (
                        <HeaderButton onClick={() => openNewTask()} icon={<PlusIcon />}>
                            New task
                        </HeaderButton>
                    )}
                </div>
            </div>
            {view === "plan" && <PlanView />}
            {view === "tasks" && <TasksView />}
            {view === "files" && <FilesView />}
            {view === "checkins" && <CheckInsView />}
            {cards.length > 0 && <div aria-hidden className="h-[min(36rem,calc(70dvh/var(--hub-scale)))]" />}
        </section>
    );
}

function Count({ n }: { n: number }) {
    return <span className="text-[12px] text-muted-foreground tabular-nums">{n}</span>;
}

// the tab bar's action. On phones just its icon, a round button; the words
// stay for screen readers and as the tooltip
function HeaderButton({ icon, children, ...props }: React.ComponentProps<"button"> & { icon: React.ReactNode; children: string }) {
    return (
        <button
            type="button"
            title={children}
            {...props}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-primary transition hover:bg-accent max-sm:w-8 max-sm:bg-accent max-sm:px-0 [&_svg]:size-3.5 max-sm:[&_svg]:size-4"
        >
            {icon}
            <span className="max-sm:sr-only">{children}</span>
        </button>
    );
}

// ---- Tasks ----

function TasksView() {
    const { tasks, team, filter, setFilter, isLate, today } = useOngoing();
    const byWho = tasks.filter((t) =>
        filter.who === "all" ? true : filter.who === "none" ? t.assignees.length === 0 : t.assignees.includes(filter.who),
    );
    const shown = byWho.filter((t) =>
        filter.show === "open" ? t.status === "ongoing"
        : filter.show === "late" ? isLate(t)
        : filter.show === "done" ? t.status !== "ongoing"
        : true,
    );
    const sorted = sortTasks(shown);
    const weekEnd = addDays(today, 6);
    const groups = [
        { title: "Late", items: sorted.filter(isLate) },
        { title: "This week", items: sorted.filter((t) => t.status === "ongoing" && t.deadline && t.deadline >= today && t.deadline <= weekEnd) },
        { title: "Later", items: sorted.filter((t) => t.status === "ongoing" && t.deadline && t.deadline > weekEnd) },
        { title: "No due date", items: sorted.filter((t) => t.status === "ongoing" && !t.deadline) },
        { title: "Done or cancelled", items: sorted.filter((t) => t.status !== "ongoing") },
    ].filter((g) => g.items.length > 0);
    const unassigned = tasks.filter((t) => t.status === "ongoing" && t.assignees.length === 0).length;

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                {/* who: everyone, one person, or nobody yet */}
                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1">
                    <WhoChip active={filter.who === "all"} onClick={() => setFilter({ ...filter, who: "all" })}>Everyone</WhoChip>
                    {team.map((m) => (
                        <WhoChip key={m.memberId} active={filter.who === m.memberId} onClick={() => setFilter({ ...filter, who: m.memberId })} title={m.name}>
                            <Avatar name={m.name} size={20} />
                            <span className="hidden min-w-0 max-w-28 truncate sm:inline">{m.name.split(" ")[0]}</span>
                        </WhoChip>
                    ))}
                    {unassigned > 0 && (
                        <WhoChip active={filter.who === "none"} onClick={() => setFilter({ ...filter, who: "none" })}>
                            Unassigned <span className="text-warning">{unassigned}</span>
                        </WhoChip>
                    )}
                </div>
                <Segmented<TaskFilter["show"]>
                    className="ml-auto"
                    value={filter.show}
                    onChange={(show) => setFilter({ ...filter, show })}
                    options={[
                        { value: "open", label: "Open" },
                        { value: "late", label: "Late" },
                        { value: "done", label: "Done" },
                        { value: "all", label: "All" },
                    ]}
                />
            </div>
            {groups.length === 0 && <p className="py-10 text-center text-[14px] text-muted-foreground">Nothing here.</p>}
            {groups.map((g) => (
                <div key={g.title} className="mb-4">
                    <p className={cn("px-2 pb-1 text-[12px] font-medium", g.title === "Late" ? "text-destructive" : "text-muted-foreground")}>
                        {g.title} · {g.items.length}
                    </p>
                    <ul>
                        {g.items.map((t) => <TaskRow key={t.id} task={t} showPlace />)}
                    </ul>
                </div>
            ))}
        </div>
    );
}

function WhoChip({ active, className, ...props }: React.ComponentProps<"button"> & { active: boolean }) {
    return (
        <button
            type="button"
            {...props}
            className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-muted-foreground transition hover:bg-secondary",
                active && "bg-secondary font-medium text-foreground",
                className,
            )}
        />
    );
}

// ---- Files ----

function FilesView() {
    const { files, tasks, milestones, deliverables, openTask, showDeliverable, openInCard, setView, personName } = useOngoing();
    const sorted = [...files].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // what it's attached to, as a link there
    function attachedTo(f: ProjectFile): { label: string; go?: () => void } {
        if (f.scope === "sow") return { label: "Signed SOW" };
        if (f.scope === "project") return { label: "Project" };
        if (f.scope === "task") {
            const t = tasks.find((x: Task) => x.id === f.taskId);
            return { label: `Task · ${t?.title ?? "deleted"}`, go: t && (() => openTask(t.id)) };
        }
        if (f.scope === "milestone") {
            const milestone = milestones.find((m) => m.id === f.milestoneId);
            return { label: milestone?.title ?? "Milestone", go: milestone && (() => { setView("plan"); openInCard(milestone.id, null, null); }) };
        }
        const d = deliverables.find((x) => x.id === f.deliverableId);
        return { label: d?.title ?? "Deliverable", go: d && (() => showDeliverable(d.id)) };
    }

    return (
        <ul className="divide-y divide-black/[0.05]">
            {sorted.length === 0 && <li className="py-10 text-center text-[14px] text-muted-foreground">No files yet.</li>}
            {sorted.map((f) => {
                const at = attachedTo(f);
                return (
                    <li key={f.id} className="flex items-center gap-3 px-2 py-2.5">
                        <FileIcon kind={f.kind} className="size-4" />
                        <a href={f.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-left text-[14px] hover:underline">
                            {f.name}
                        </a>
                        {at.go ? (
                            <button type="button" onClick={at.go} className="max-w-[40%] truncate text-[12px] text-muted-foreground hover:text-foreground hover:underline">
                                {at.label}
                            </button>
                        ) : (
                            <span className="text-[12px] text-muted-foreground">{at.label}</span>
                        )}
                        <ProfileLink id={f.uploadedBy} title={`Added by ${personName(f.uploadedBy)}`} className="shrink-0 rounded-full">
                            <Avatar name={personName(f.uploadedBy)} size={20} className="pointer-events-none" />
                        </ProfileLink>
                        <span className="w-14 text-right text-[12px] text-muted-foreground tabular-nums">{fmtShort(nyDay(f.createdAt))}</span>
                    </li>
                );
            })}
        </ul>
    );
}
