"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckIcon, FolderOpenIcon, MailIcon, NetworkIcon, PlusIcon, UsersIcon } from "lucide-react";
import { ProfileLink } from "@/components/hub/ui";
import { Avatar } from "@/components/brand";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { updateTaskAction } from "./actions/tasks/updateTask";
import { assignToTaskAction } from "./actions/taskMembers/assignToTask";
import { useSave } from "./[projectId]/_sow/ui";
import { fmtWeekday, toDays } from "./[projectId]/_sow/dates";
import type { OngoingSummary, OpenSummary } from "./summary";

// The parts of a project panel that do something. Each sits above the panel's
// own link (relative z-10), which covers the panel and opens the project

type Task = OngoingSummary["tasks"][number];
type TeamMember = OngoingSummary["team"][number];

// "2 days late", "Today", "Tomorrow", "Wed, Dec 23"
function dueText(day: string | null, today: string) {
    if (!day) return "No due date";
    const diff = toDays(day) - toDays(today);
    if (diff < 0) return `${-diff} ${diff === -1 ? "day" : "days"} late`;
    return diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : fmtWeekday(day);
}

// the task's name opens it in the project page's dock; under it, where it belongs
function TaskText({ task, className }: { task: Task; className?: string }) {
    return (
        <span className="min-w-0 flex-1">
            <Link
                href={`/hub/projects/${task.projectId}?task=${task.taskNo}`}
                className={cn("relative z-10 text-[14px] leading-snug font-medium underline-offset-4 transition hover:underline", className)}
            >
                {task.title}
            </Link>
            <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-foreground/70">
                <FolderOpenIcon className="size-3.5 shrink-0" />
                <span className="min-w-0 truncate">{task.place}</span>
            </span>
        </span>
    );
}

function Due({ task, today }: { task: Task; today: string }) {
    return <span className={cn("shrink-0 text-[13px] leading-snug", task.late && "font-medium text-destructive")}>{dueText(task.deadline, today)}</span>;
}

// one of your tasks: check it off here. It stays crossed out until the page
// reloads without it; if saving fails, the check comes back off
export function MyTask({ task, today }: { task: Task; today: string }) {
    const [done, setDone] = useState(false);
    const [, save] = useSave();

    async function check() {
        setDone(true);
        const saved = await save(() => updateTaskAction({ projectId: task.projectId, taskNo: task.taskNo, status: "completed" }));
        if (!saved) setDone(false);
    }

    return (
        <li className="flex items-start gap-3 py-2.5">
            <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={`Mark ${task.title} done`}
                disabled={done}
                onClick={check}
                className={cn(
                    "relative z-10 mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full ring-1 transition",
                    done ? "bg-primary ring-primary" : "ring-black/20 hover:ring-primary/60",
                )}
            >
                {done && <CheckIcon className="size-3 text-white" strokeWidth={3} />}
            </button>
            <TaskText task={task} className={cn(done && "line-through opacity-50")} />
            <Due task={task} today={today} />
        </li>
    );
}

// a task nobody has, for the PM: a dashed ring where the check would be, and Assign
// with the project's team. The pick shows right away; if saving fails, it's undone
export function UnassignedTask({ task, team, today }: { task: Task; team: TeamMember[]; today: string }) {
    const [open, setOpen] = useState(false);
    const [assignee, setAssignee] = useState<string | null>(null);
    const [, save] = useSave();

    async function pick(m: TeamMember) {
        setOpen(false);
        setAssignee(m.name);
        const saved = await save(() => assignToTaskAction({ projectId: task.projectId, taskNo: task.taskNo, memberId: m.memberId }));
        if (!saved) setAssignee(null);
    }

    return (
        <li className="flex items-center gap-3 py-2.5">
            {assignee
                ? <Avatar name={assignee} size={18} className="mt-px self-start" />
                : <span className="mt-px size-[18px] shrink-0 self-start rounded-full border border-dashed border-black/40" />}
            <TaskText task={task} />
            <Due task={task} today={today} />
            {assignee ? (
                <span className="flex h-8 shrink-0 items-center text-[13px]">{assignee}</span>
            ) : (
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger className="relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90">
                        <PlusIcon className="size-3.5" /> Assign
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-60">
                        {team.map((m) => (
                            <button
                                key={m.memberId}
                                type="button"
                                onClick={() => pick(m)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[14px] transition hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
                            >
                                <Avatar name={m.name} size={24} />
                                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                                <span className="text-[12px] text-muted-foreground">{m.projectRole === "manager" ? "PM" : "Analyst"}</span>
                            </button>
                        ))}
                    </PopoverContent>
                </Popover>
            )}
        </li>
    );
}

function BlockTitle({ icon, title, right }: { icon: React.ReactNode; title: string; right?: React.ReactNode }) {
    return (
        <div className="flex items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">{icon}</span>
            <span className="flex-1 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">{title}</span>
            {right !== undefined && <span className="text-muted-foreground">{right}</span>}
        </div>
    );
}

// the PM's Team button on an open project: hover, click or tap shows the team
// with their roles and email, then who signs off on the SOW
export function TeamPopover({ team, chain }: { team: TeamMember[]; chain: OpenSummary["chain"] }) {
    // the PM first, then analysts by name
    const people = [...team].sort((a, b) => (a.projectRole === "manager" ? 0 : 1) - (b.projectRole === "manager" ? 0 : 1));
    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={100}
                aria-label="Team"
                className="relative z-10 flex size-8 items-center justify-center rounded-full bg-secondary text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
                <UsersIcon className="size-4" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-3.5 text-[13px]">
                <BlockTitle icon={<UsersIcon className="size-3.5" />} title="Team" right={team.length} />
                <ul className="mt-3 flex flex-col gap-2.5">
                    {people.map((m) => (
                        <li key={m.memberId} className="flex items-center gap-3">
                            <Avatar name={m.name} size={30} />
                            <span className="min-w-0 flex-1">
                                <ProfileLink id={m.memberId} className="block truncate font-medium">{m.name}</ProfileLink>
                                <span className="block text-muted-foreground">{m.projectRole === "manager" ? "Project manager" : "Analyst"}</span>
                            </span>
                            <a href={`mailto:${m.email}`} aria-label={`Email ${m.name}`} className="text-muted-foreground transition hover:text-foreground">
                                <MailIcon className="size-4" />
                            </a>
                        </li>
                    ))}
                </ul>
                <div className="mt-3.5 border-t border-black/[0.06] pt-3.5">
                    <BlockTitle icon={<NetworkIcon className="size-3.5" />} title="Chain of command" />
                </div>
                <dl className="mt-3 flex flex-col gap-1.5">
                    {chain.map((c) => (
                        <div key={c.label} className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">{c.label}</dt>
                            <dd className={cn(!c.name && "text-muted-foreground")}>
                                {c.name ? <ProfileLink id={c.id}>{c.name}</ProfileLink> : "Not picked yet"}
                            </dd>
                        </div>
                    ))}
                </dl>
            </PopoverContent>
        </Popover>
    );
}
