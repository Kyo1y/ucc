"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon, UploadIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { addDays, fmtShort } from "@/app/hub/projects/[projectId]/_sow/dates";
import { TODAY, type MockFile, type Task } from "./data";
import { isLate, personName, useMock, type TaskFilter } from "./store";
import { FileIcon, Segmented, TaskRow, sortTasks } from "./bits";
import { CheckInsView } from "./checkin";
import { PlanView } from "./plan";

// The work area: one switch, four ways into the same project.
//   Plan:      the milestones on a time axis; they open as cards in the dock
//   Tasks:     every task in one list, by person and due date
//   Files:     everything uploaded or linked, and what it's attached to
//   Check-ins: the PM's weekly reports, and the weeks without one
export function Work() {
    const { view, setView, tasks, files, due, addTask, setOpenTaskId, notWired } = useMock();
    const openCount = tasks.filter((t) => t.status === "ongoing").length;
    const owed = due.state === "due_soon" || due.state === "due_today" || due.state === "late";
    const sticky = view !== "plan";
    const { sectionRef, barRef, stuck } = useStuck(sticky);

    return (
        <section ref={sectionRef} id="work" aria-label="Work" className="min-w-0 flex-1 scroll-mt-14 bg-card p-5 pb-24 lg:scroll-mt-0">
            {/* scroll-mt-14: scrolled to (store's showTasks), the section stops under the hub's top bar below lg */}
            {/* the tabs stay in reach while a long list scrolls; the plan is short and keeps the room.
                top-14 below lg: under the hub's top bar (components/hub/shell.tsx).
                Once the list runs under it, a line marks where the bar ends */}
            <div
                ref={barRef}
                className={cn(
                    "flex flex-wrap items-center gap-3",
                    sticky ? "sticky top-14 z-20 -mx-5 -mt-5 mb-2 border-b bg-card/90 px-5 pt-5 pb-3 backdrop-blur transition-colors lg:top-0" : "mb-5",
                    sticky && (stuck ? "border-black/[0.08]" : "border-transparent"),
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
                    {view === "files" ? (
                        <HeaderButton onClick={() => notWired("Upload or paste a link")} icon={<UploadIcon />}>
                            Add file
                        </HeaderButton>
                    ) : view === "checkins" ? null : (
                        <HeaderButton onClick={() => setOpenTaskId(addTask({ title: "", milestoneId: null, deliverableId: null }))} icon={<PlusIcon />}>
                            New task
                        </HeaderButton>
                    )}
                </div>
            </div>
            {view === "plan" && <PlanView />}
            {view === "tasks" && <TasksView />}
            {view === "files" && <FilesView />}
            {view === "checkins" && <CheckInsView />}
        </section>
    );
}

// whether the sticky bar is stuck: its section has scrolled up past the
// bar's sticky top, so the content now passes under it
function useStuck(on: boolean) {
    const sectionRef = useRef<HTMLElement>(null);
    const barRef = useRef<HTMLDivElement>(null);
    const [stuck, setStuck] = useState(false);
    useEffect(() => {
        if (!on) return;
        const check = () => {
            const section = sectionRef.current;
            const bar = barRef.current;
            if (!section || !bar) return;
            setStuck(section.getBoundingClientRect().top < parseFloat(getComputedStyle(bar).top));
        };
        const frame = requestAnimationFrame(check);
        window.addEventListener("scroll", check, { passive: true });
        window.addEventListener("resize", check);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("scroll", check);
            window.removeEventListener("resize", check);
        };
    }, [on]);
    return { sectionRef, barRef, stuck: on && stuck };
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
    const { tasks, team, filter, setFilter } = useMock();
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
    const weekEnd = addDays(TODAY, 6);
    const groups = [
        { title: "Late", items: sorted.filter(isLate) },
        { title: "This week", items: sorted.filter((t) => t.status === "ongoing" && t.deadline && t.deadline >= TODAY && t.deadline <= weekEnd) },
        { title: "Later", items: sorted.filter((t) => t.status === "ongoing" && t.deadline && t.deadline > weekEnd) },
        { title: "No due date", items: sorted.filter((t) => t.status === "ongoing" && !t.deadline) },
        { title: "Done or cancelled", items: sorted.filter((t) => t.status !== "ongoing") },
    ].filter((g) => g.items.length > 0);
    const unassigned = tasks.filter((t) => t.status === "ongoing" && t.assignees.length === 0).length;

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                {/* who: everyone, one person, or nobody yet */}
                <div className="flex items-center gap-1">
                    <WhoChip active={filter.who === "all"} onClick={() => setFilter({ ...filter, who: "all" })}>Everyone</WhoChip>
                    {team.map((m) => (
                        <WhoChip key={m.id} active={filter.who === m.id} onClick={() => setFilter({ ...filter, who: m.id })} title={m.name}>
                            <Avatar name={m.name} size={20} />
                            <span className="hidden sm:inline">{m.name.split(" ")[0]}</span>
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
    const { files, tasks, deliverables, setOpenTaskId, showDeliverable, notWired } = useMock();
    const sorted = [...files].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    // what it's attached to, as a link there
    function attachedTo(f: MockFile): { label: string; go?: () => void } {
        if (f.scope === "sow") return { label: "Signed SOW" };
        if (f.scope === "project") return { label: "Project" };
        if (f.scope === "task") {
            const t = tasks.find((x: Task) => x.id === f.taskId);
            return { label: `Task · ${t?.title ?? "deleted"}`, go: t && (() => setOpenTaskId(t.id)) };
        }
        const d = deliverables.find((x) => x.id === f.deliverableId);
        return { label: d?.title ?? "Deliverable", go: d && (() => showDeliverable(d.id)) };
    }

    return (
        <ul className="divide-y divide-black/[0.05]">
            {sorted.map((f) => {
                const at = attachedTo(f);
                return (
                    <li key={f.id} className="flex items-center gap-3 px-2 py-2.5">
                        <FileIcon kind={f.kind} className="size-4" />
                        <button type="button" onClick={() => notWired(`Open "${f.name}" in Drive`)} className="min-w-0 flex-1 truncate text-left text-[14px] hover:underline">
                            {f.name}
                        </button>
                        {at.go ? (
                            <button type="button" onClick={at.go} className="max-w-[40%] truncate text-[12px] text-muted-foreground hover:text-foreground hover:underline">
                                {at.label}
                            </button>
                        ) : (
                            <span className="text-[12px] text-muted-foreground">{at.label}</span>
                        )}
                        <Avatar name={personName(f.uploadedBy)} size={20} />
                        <span className="w-14 text-right text-[12px] text-muted-foreground tabular-nums">{fmtShort(f.createdAt)}</span>
                    </li>
                );
            })}
        </ul>
    );
}
