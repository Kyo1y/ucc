"use client";

import { CheckIcon, Link2Icon, PlusIcon, Trash2Icon, UploadIcon, XIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { EditableText } from "@/app/hub/projects/[projectId]/_sow/ui";
import type { Task, TaskStatus } from "./data";
import { isLate, personName, useMock } from "./store";
import { FileChip, Segmented, Sheet, SheetButton } from "./bits";

// A task, opened from any list: a panel from the right over the page.
// Everything about one task is here: where it sits, who, when, notes, files
export function TaskSheet() {
    const { tasks, openTaskId, setOpenTaskId } = useMock();
    const task = tasks.find((t) => t.id === openTaskId);
    return (
        <Sheet open={!!task} onClose={() => setOpenTaskId(null)} label={task?.title ?? "Task"} fromBottom>
            {/* key: a different task starts with fresh fields */}
            {task && <TaskBody key={task.id} task={task} />}
        </Sheet>
    );
}

// also the task view in a dock card; `inCard` fits it to the card, where
// the back button already says where the task sits, so it can't be moved there
export function TaskBody({ task, inCard }: { task: Task; inCard?: boolean }) {
    const { updateTask, removeTask, files, notWired } = useMock();
    const taskFiles = files.filter((f) => f.taskId === task.id);

    return (
        <>
            <div className={cn("flex-1 overflow-y-auto", inCard ? "px-6 pt-2 pb-8" : "px-6 pt-6 pb-10 sm:px-8")}>
                {/* a new task has no title yet: the field shows as one and takes the cursor */}
                <EditableText
                    value={task.title}
                    required
                    autoFocus={!task.title}
                    onCommit={(title) => updateTask(task.id, { title })}
                    placeholder="Task title"
                    aria-label="Title"
                    className={cn(
                        "w-full text-[22px] leading-tight font-semibold tracking-tight",
                        !inCard && "max-w-[calc(100%-2.5rem)]", // clear of the panel's close button
                        !task.title && "bg-secondary py-1 hover:bg-secondary focus:bg-secondary",
                    )}
                />

                <dl className="mt-6 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3.5 text-[14px]">
                    {!inCard && <PlaceFields task={task} />}

                    <dt className="text-muted-foreground">Status</dt>
                    <dd>
                        <Segmented<TaskStatus>
                            value={task.status}
                            onChange={(status) => updateTask(task.id, { status })}
                            options={[
                                // open: light blue; open and past due: garnet
                                { value: "ongoing", label: "Open", on: isLate(task) ? "bg-primary text-primary-foreground" : "bg-sky-400 text-white" },
                                { value: "completed", label: "Done", on: "bg-success text-white" },
                                { value: "cancelled", label: "Cancelled" },
                            ]}
                        />
                    </dd>

                    <dt className="text-muted-foreground">Due</dt>
                    <dd className="flex items-center gap-2">
                        <input
                            type="date"
                            value={task.deadline ?? ""}
                            onChange={(e) => updateTask(task.id, { deadline: e.target.value || null })}
                            className={cn("field h-9 w-auto rounded-lg text-[14px]", isLate(task) && "text-destructive")}
                        />
                        {isLate(task) && <span className="text-[12px] font-medium text-destructive">Late</span>}
                    </dd>

                    <dt className="self-start pt-1 text-muted-foreground">Assigned</dt>
                    <dd>
                        <AssigneePicker task={task} />
                    </dd>
                </dl>

                <p className="mt-7 mb-1.5 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Notes</p>
                <EditableText
                    value={task.description}
                    multiline
                    onCommit={(description) => updateTask(task.id, { description })}
                    placeholder="What does done look like?"
                    aria-label="Notes"
                    className="w-full text-[14px] leading-relaxed"
                />

                <p className="mt-5 mb-2 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Files</p>
                {taskFiles.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                        {taskFiles.map((f) => <FileChip key={f.id} file={f} />)}
                    </div>
                )}
                <div className="flex gap-2">
                    <SheetButton onClick={() => notWired("Upload a file")}>
                        <UploadIcon className="size-3.5" /> Upload
                    </SheetButton>
                    <SheetButton onClick={() => notWired("Paste a link")}>
                        <Link2Icon className="size-3.5" /> Paste link
                    </SheetButton>
                    <SheetButton onClick={() => removeTask(task.id)} className="ml-auto text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                        <Trash2Icon className="size-3.5" /> Delete task
                    </SheetButton>
                </div>
            </div>
        </>
    );
}

// where the task goes: a milestone (or none, project-wide), then one of
// that milestone's deliverables (or none, the milestone's own task).
// A new milestone clears the deliverable, which belonged to the old one.
// "none" stands for null: the select wants a string
function PlaceFields({ task }: { task: Task }) {
    const { milestones, deliverables, updateTask } = useMock();
    const own = deliverables.filter((d) => d.milestoneId === task.milestoneId);
    const milestoneItems = [{ value: "none", label: "None, project-wide" }, ...milestones.map((m, i) => ({ value: m.id, label: `${i + 1}. ${m.title}` }))];
    const deliverableItems = [
        { value: "none", label: task.milestoneId ? "None, the milestone's own task" : "Pick a milestone first" },
        ...own.map((d) => ({ value: d.id, label: d.title })),
    ];

    return (
        <>
            <dt className="text-muted-foreground">Milestone</dt>
            <dd>
                <PlaceSelect
                    label="Milestone"
                    value={task.milestoneId ?? "none"}
                    items={milestoneItems}
                    onChange={(v) => updateTask(task.id, { milestoneId: v === "none" ? null : v, deliverableId: null })}
                />
            </dd>

            <dt className="text-muted-foreground">Deliverable</dt>
            <dd>
                <PlaceSelect
                    label="Deliverable"
                    value={task.deliverableId ?? "none"}
                    items={deliverableItems}
                    disabled={!task.milestoneId}
                    onChange={(v) => updateTask(task.id, { deliverableId: v === "none" ? null : v })}
                />
            </dd>
        </>
    );
}

// the app's select (as in the SOW editor), sized like the date field next to it
function PlaceSelect({ label, value, items, disabled, onChange }: {
    label: string; value: string; items: { value: string; label: string }[]; disabled?: boolean; onChange: (v: string) => void;
}) {
    return (
        <Select value={value} onValueChange={(v) => v && onChange(v)} items={items} disabled={disabled}>
            <SelectTrigger aria-label={label} className="h-9 w-full max-w-xs rounded-lg border-transparent bg-secondary text-[14px] data-[size=default]:h-9">
                <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
                {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
            </SelectContent>
        </Select>
    );
}

// the team as a checklist: a click adds or removes someone
function AssigneePicker({ task }: { task: Task }) {
    const { team, updateTask } = useMock();
    const toggle = (id: string) =>
        updateTask(task.id, { assignees: task.assignees.includes(id) ? task.assignees.filter((x) => x !== id) : [...task.assignees, id] });

    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {task.assignees.map((id) => (
                <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-secondary py-0.5 pr-1 pl-0.5 text-[13px]">
                    <Avatar name={personName(id)} size={22} />
                    {personName(id)}
                    <button type="button" onClick={() => toggle(id)} aria-label={`Unassign ${personName(id)}`} className="rounded-full p-0.5 text-muted-foreground hover:bg-black/10 hover:text-foreground">
                        <XIcon className="size-3" />
                    </button>
                </span>
            ))}
            <Popover>
                <PopoverTrigger className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[13px] text-muted-foreground ring-1 ring-black/[0.08] ring-inset transition hover:bg-secondary hover:text-foreground">
                    <PlusIcon className="size-3.5" /> {task.assignees.length ? "Add" : "Assign"}
                </PopoverTrigger>
                <PopoverContent className="w-60 p-1.5">
                    {team.map((m) => {
                        const on = task.assignees.includes(m.id);
                        return (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => toggle(m.id)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[14px] transition hover:bg-secondary"
                            >
                                <Avatar name={m.name} size={24} />
                                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                                <span className="text-[12px] text-muted-foreground">{m.role === "manager" ? "PM" : "Analyst"}</span>
                                <CheckIcon className={cn("size-3.5 text-primary", !on && "invisible")} />
                            </button>
                        );
                    })}
                </PopoverContent>
            </Popover>
        </div>
    );
}
