"use client";

import { ProfileLink } from "@/components/hub/ui";
import { useState } from "react";
import { CheckIcon, ChevronDownIcon, FolderOpenIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { EditableText, GHOST_FIELD, Kbd, oneLine } from "../_sow/ui";
import type { Task, TaskStatus } from "./data";
import { useOngoing, useTaskPlace } from "./store";
import { FileChip, Segmented, SheetButton } from "./bits";
import { AddFile } from "./file-add";
import { DateField } from "./date-field";

type TaskDraft = Omit<Task, "id" | "completedAt" | "status">;

export function NewTask({ initialLocation, onCreated, onDiscard }: {
    initialLocation: Pick<TaskDraft, "milestoneId" | "deliverableId">; onCreated: (id: string) => void; onDiscard: () => void;
}) {
    const { addTask, saving } = useOngoing();
    const [draft, setDraft] = useState<TaskDraft>({
        title: "", description: "", deadline: null, ...initialLocation, assignees: [],
    });

    return (
        <form
            className="flex min-h-0 flex-1 flex-col"
            onKeyDown={(e) => {
                if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (!e.repeat && !saving && draft.title.trim()) e.currentTarget.requestSubmit();
            }}
            onSubmit={async (e) => {
                e.preventDefault();
                if (saving || !draft.title.trim()) return;
                const id = await addTask({ ...draft, title: draft.title.trim() });
                if (id) onCreated(id);
            }}
        >
            <TaskBody
                task={{ ...draft, id: "", status: "ongoing", completedAt: null }}
                onDraftChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
                onDiscard={onDiscard}
            />
        </form>
    );
}

export function TaskBody({ task, onDraftChange, onDiscard }: {
    task: Task; onDraftChange?: (patch: Partial<TaskDraft>) => void; onDiscard?: () => void;
}) {
    const { project, updateTask, removeTask, toggleAssignee, files, canEditTask, canManage, isLate, saving } = useOngoing();
    const creating = !!onDraftChange;
    const editable = creating || canEditTask(task);
    const update = (patch: Partial<Omit<TaskDraft, "assignees">>) => onDraftChange ? onDraftChange(patch) : updateTask(task.id, patch);
    const toggle = (id: string) => onDraftChange
        ? onDraftChange({ assignees: task.assignees.includes(id) ? task.assignees.filter((memberId) => memberId !== id) : [...task.assignees, id] })
        : toggleAssignee(task, id);
    const titleClass = cn(
        "w-full text-[22px] leading-tight font-semibold tracking-tight",
        !task.title && "bg-secondary py-1 hover:bg-secondary focus:bg-secondary",
    );
    const taskFiles = files.filter((f) => f.taskId === task.id);

    return (
        <>
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto wrap-anywhere px-5 pt-1 pb-6">
                {creating ? (
                    <textarea
                        autoFocus
                        required
                        rows={1}
                        value={task.title}
                        onChange={(e) => update({ title: oneLine(e.target.value) })}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                e.currentTarget.blur();
                            }
                        }}
                        placeholder="Task title"
                        aria-label="Title"
                        disabled={saving}
                        className={cn(GHOST_FIELD, titleClass)}
                    />
                ) : (
                    <EditableText
                        value={task.title}
                        required
                        readOnly={!editable}
                        onCommit={(title) => update({ title })}
                        placeholder="Task title"
                        aria-label="Title"
                        className={titleClass}
                    />
                )}

                <TaskLocation task={task} update={update} editable={editable} creating={creating} />

                <dl className="mt-4 grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3 text-[13px]">

                    {!creating && (
                        <>
                            <dt className="text-muted-foreground">Status</dt>
                            <dd>
                                <Segmented<TaskStatus>
                                    value={task.status}
                                    disabled={!editable || saving}
                                    onChange={(status) => updateTask(task.id, { status })}
                                    options={[
                                        // open: light blue; open and past due: garnet
                                        { value: "ongoing", label: "Open", on: isLate(task) ? "bg-primary text-primary-foreground" : "bg-sky-400 text-white" },
                                        { value: "completed", label: "Done", on: "bg-success text-white" },
                                        { value: "cancelled", label: "Cancelled" },
                                    ]}
                                />
                            </dd>
                        </>
                    )}

                    <dt className="text-muted-foreground">Due</dt>
                    <dd className="flex min-w-0 flex-wrap items-center gap-2">
                        <DateField
                            value={task.deadline}
                            label="Due date"
                            disabled={!editable || saving}
                            onChange={(deadline) => update({ deadline })}
                            className={cn(editable && "disabled:opacity-100", isLate(task) && "text-destructive")}
                        />
                        {isLate(task) && <span className="text-[12px] font-medium text-destructive">Late</span>}
                    </dd>

                    <dt className="self-start pt-1 text-muted-foreground">Assigned</dt>
                    <dd>
                        <AssigneePicker task={task} toggle={toggle} />
                    </dd>
                </dl>

                <p className="mt-7 mb-1.5 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Notes</p>
                {creating ? (
                    <textarea
                        rows={1}
                        value={task.description}
                        onChange={(e) => update({ description: e.target.value })}
                        placeholder="Add task notes"
                        aria-label="Notes"
                        disabled={saving}
                        className={cn(GHOST_FIELD, "w-full text-[14px] leading-relaxed")}
                    />
                ) : (
                    <EditableText
                        value={task.description}
                        readOnly={!editable}
                        multiline
                        onCommit={(description) => update({ description })}
                        placeholder="Add task notes"
                        aria-label="Notes"
                        className="w-full text-[14px] leading-relaxed"
                    />
                )}

                {creating ? (
                    <div className="mt-5 flex flex-wrap justify-end gap-2">
                        <SheetButton type="button" disabled={saving} onClick={onDiscard} className="text-muted-foreground disabled:opacity-100">
                            Discard
                        </SheetButton>
                        <button
                            type="submit"
                            aria-keyshortcuts="Meta+Enter Control+Enter"
                            disabled={!task.title.trim() || saving}
                            className={cn("inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-foreground", !task.title.trim() && "opacity-50")}
                        >
                            {saving ? "Creating…" : "Create task"}
                            <Kbd className="hidden bg-white/15 text-primary-foreground any-pointer-fine:inline-flex">⌘↵</Kbd>
                        </button>
                    </div>
                ) : (
                    <>
                        <p className="mt-5 mb-2 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Files</p>
                        {taskFiles.length > 0 && (
                            <div className="mb-2 flex flex-wrap gap-1.5">
                                {taskFiles.map((f) => <FileChip key={f.id} file={f} />)}
                            </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                            {editable && <AddFile target={{ projectId: project.id, scope: "task", taskNo: task.id }} />}
                            {canManage && <SheetButton disabled={saving} onClick={() => removeTask(task.id)} className="ml-auto text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-100">
                                <Trash2Icon className="size-3.5" /> Delete task
                            </SheetButton>}
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

// A single location choice sets both parent IDs together.
function TaskLocation({ task, update, editable, creating }: {
    task: Task; update: (patch: Pick<Task, "milestoneId" | "deliverableId">) => void;
    editable: boolean; creating: boolean;
}) {
    const { milestones, deliverables, saving } = useOngoing();
    const place = useTaskPlace()(task);
    const [open, setOpen] = useState(false);

    function closeOnTab(e: React.KeyboardEvent) {
        if (!open || e.key !== "Tab" || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
    }

    function pick(milestoneId: string | null, deliverableId: string | null) {
        setOpen(false);
        if (task.milestoneId !== milestoneId || task.deliverableId !== deliverableId) update({ milestoneId, deliverableId });
    }

    if (!editable) {
        return (
            <p className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
                <FolderOpenIcon className="size-3.5 shrink-0" />
                <span className="min-w-0 wrap-anywhere">{place}</span>
            </p>
        );
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                disabled={saving}
                onKeyDownCapture={closeOnTab}
                title={place}
                aria-label={creating ? `Task location: ${place}` : `Move task: ${place}`}
                className="-ml-1.5 mt-1 inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[12px] text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
                <FolderOpenIcon className="size-3.5 shrink-0" />
                <span className="min-w-0 truncate">{place}</span>
                {!creating && <span className="shrink-0 font-medium text-primary">Move</span>}
                <ChevronDownIcon className="size-3 shrink-0" />
            </PopoverTrigger>
            <PopoverContent onKeyDownCapture={closeOnTab} className="max-h-[min(24rem,calc(60dvh/var(--hub-scale)))] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto p-1.5">
                <div className="flex items-center justify-between gap-2 px-2 pt-1 pb-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">{creating ? "Task location" : "Move task to"}</p>
                    <Kbd className="hidden any-pointer-fine:inline-flex">Esc | Tab</Kbd>
                </div>
                <LocationOption
                    kind="project"
                    label="Project-wide"
                    selected={!task.milestoneId}
                    onClick={() => pick(null, null)}
                    disabled={saving}
                />
                {milestones.map((milestone) => {
                    const own = deliverables.filter((d) => d.milestoneId === milestone.id);
                    return (
                        <div key={milestone.id} className="mt-1 border-t border-black/[0.06] pt-1">
                            <LocationOption
                                kind="milestone"
                                label={milestone.title}
                                selected={task.milestoneId === milestone.id && !task.deliverableId}
                                onClick={() => pick(milestone.id, null)}
                                disabled={saving}
                                hasChildren={own.length > 0}
                            />
                            {own.map((d, index) => (
                                <LocationOption
                                    key={d.id}
                                    kind="deliverable"
                                    label={d.title}
                                    selected={task.milestoneId === milestone.id && task.deliverableId === d.id}
                                    onClick={() => pick(milestone.id, d.id)}
                                    disabled={saving}
                                    last={index === own.length - 1}
                                />
                            ))}
                        </div>
                    );
                })}
            </PopoverContent>
        </Popover>
    );
}

function LocationOption({ kind, label, selected, onClick, disabled, hasChildren, last }: {
    kind: "project" | "milestone" | "deliverable";
    label: string;
    selected: boolean;
    onClick: () => void;
    disabled: boolean;
    hasChildren?: boolean;
    last?: boolean;
}) {
    const nested = kind === "deliverable";
    return (
        <button
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={onClick}
            className={cn(
                "relative flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] leading-5 transition hover:bg-secondary",
                nested ? "pl-8 text-foreground/80" : "font-medium",
                selected && "bg-accent text-primary hover:bg-accent",
            )}
        >
            {kind === "project" ? (
                <FolderOpenIcon className={cn("size-3.5 shrink-0", !selected && "text-muted-foreground")} />
            ) : nested ? (
                <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.75 flex items-center">
                    <span className={cn("absolute top-0 left-0 w-px -translate-x-1/2 bg-black/10", last ? "h-[calc(50%+0.5px)]" : "h-full")} />
                    <span className="h-px w-1.25 bg-black/10" />
                    <span className={cn("size-1.5 rounded-full", selected ? "bg-primary" : "bg-muted-foreground/40")} />
                </span>
            ) : (
                <>
                    {hasChildren && <span aria-hidden className="pointer-events-none absolute top-1/2 bottom-0 left-3.75 w-px -translate-x-1/2 bg-black/10" />}
                    <span aria-hidden className="relative flex size-3.5 shrink-0 items-center justify-center">
                        <span className={cn("size-2.5 rounded-full ring-1", selected ? "bg-primary ring-primary" : "bg-card ring-muted-foreground/50")} />
                    </span>
                </>
            )}
            <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
            {selected && <CheckIcon className="size-3.5 shrink-0" />}
        </button>
    );
}

// the team as a checklist: a click adds or removes someone
function AssigneePicker({ task, toggle }: { task: Task; toggle: (id: string) => void }) {
    const { team, personName, canManage, saving } = useOngoing();

    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {task.assignees.map((id) => (
                <span key={id} className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-secondary py-0.5 pr-1 pl-0.5 text-[13px]">
                    <ProfileLink id={id} title={personName(id)} className="inline-flex min-w-0 items-center gap-1.5">
                        <Avatar name={personName(id)} size={22} className="pointer-events-none" />
                        <span className="min-w-0 truncate">{personName(id)}</span>
                    </ProfileLink>
                    {canManage && <button type="button" disabled={saving} onClick={() => toggle(id)} aria-label={`Unassign ${personName(id)}`} className="shrink-0 rounded-full p-0.5 text-muted-foreground hover:bg-black/10 hover:text-foreground">
                        <XIcon className="size-3" />
                    </button>}
                </span>
            ))}
            {canManage && <Popover>
                <PopoverTrigger disabled={saving} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[13px] text-muted-foreground ring-1 ring-black/[0.08] ring-inset transition hover:bg-secondary hover:text-foreground">
                    <PlusIcon className="size-3.5" /> {task.assignees.length ? "Add" : "Assign"}
                </PopoverTrigger>
                <PopoverContent className="w-60 max-w-[calc(100vw-2rem)] p-1.5">
                    {team.map((m) => {
                        const on = task.assignees.includes(m.memberId);
                        return (
                            <button
                                key={m.memberId}
                                type="button"
                                onClick={() => toggle(m.memberId)}
                                disabled={saving}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[14px] transition hover:bg-secondary"
                            >
                                <Avatar name={m.name} size={24} />
                                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                                {on && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
                                <span className="shrink-0 text-[12px] text-muted-foreground">{m.projectRole === "manager" ? "PM" : "Analyst"}</span>
                            </button>
                        );
                    })}
                </PopoverContent>
            </Popover>}
            {!canManage && task.assignees.length === 0 && <span className="text-muted-foreground">Unassigned</span>}
        </div>
    );
}
