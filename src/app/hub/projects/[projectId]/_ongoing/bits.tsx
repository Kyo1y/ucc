"use client";

import { useRef } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { CheckIcon, ChevronDownIcon, FileTextIcon, Link2Icon, MailIcon, PaperclipIcon, PhoneIcon, PlusIcon, PresentationIcon, SheetIcon, XIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { cn, pageZoom } from "@/lib/utils";
import { addDays, fmtShort } from "../_sow/dates";
import type { FileKind, ProjectFile, Task } from "./data";
import { useOngoing, useTaskPlace } from "./store";

// a task's check: round. A deliverable's: square, so the two never read alike
export function Check({ checked, onChange, label, square, disabled }: {
    checked: boolean; onChange: () => void; label: string; square?: boolean; disabled?: boolean;
}) {
    const { saving } = useOngoing();
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled || saving}
            onClick={onChange}
            className={cn(
                "flex size-[18px] shrink-0 items-center justify-center ring-1 transition",
                disabled && "opacity-40",
                square ? "rounded-[5px]" : "rounded-full",
                checked ? (square ? "bg-success ring-success" : "bg-primary ring-primary") : "ring-black/20 hover:ring-primary/60",
            )}
        >
            {checked && <CheckIcon className="size-3 text-white" strokeWidth={3} />}
        </button>
    );
}

// "Today", "Tomorrow", "Dec 15"; red once it's late
export function Due({ day, late, className }: { day: string | null; late?: boolean; className?: string }) {
    const { today } = useOngoing();
    const text = !day ? "No date" : day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : fmtShort(day);
    return (
        <span className={cn("shrink-0 text-[12px] whitespace-nowrap tabular-nums", late ? "font-medium text-destructive" : day ? "text-muted-foreground" : "text-muted-foreground/50", className)}>
            {text}
        </span>
    );
}

// overlapping faces; a dashed ring when nobody has it
export function Assignees({ ids, size = 22 }: { ids: string[]; size?: number }) {
    const { personName } = useOngoing();
    if (ids.length === 0) {
        return <span title="Unassigned" className="shrink-0 rounded-full border border-dashed border-black/25" style={{ width: size, height: size }} />;
    }
    return (
        <span className="flex shrink-0 -space-x-1.5">
            {ids.map((id) => (
                <Avatar key={id} name={personName(id)} size={size} className="ring-2 ring-card" />
            ))}
        </span>
    );
}

// one line per task, wherever tasks are listed. A click opens the task:
// in its panel, or where onOpen says (a dock card)
export function TaskRow({ task, showPlace, onOpen }: { task: Task; showPlace?: boolean; onOpen?: (id: string) => void }) {
    const { updateTask, openTask, files, isLate, canEditTask } = useOngoing();
    const place = useTaskPlace();
    const done = task.status === "completed";
    const cancelled = task.status === "cancelled";
    const fileCount = files.filter((f) => f.taskId === task.id).length;

    return (
        <li className="relative isolate flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-black/[0.03]">
            <div className="relative z-10 flex shrink-0">
                <Check
                    checked={done}
                    disabled={cancelled || !canEditTask(task)}
                    label={`Mark "${task.title}" ${done ? "not done" : "done"}`}
                    onChange={() => updateTask(task.id, { status: done ? "ongoing" : "completed" })}
                />
            </div>
            <button type="button" onClick={() => (onOpen ?? openTask)(task.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left after:absolute after:inset-0 after:rounded-lg after:content-['']">
                <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-[14px]", (done || cancelled) && "text-muted-foreground line-through decoration-black/25")}>
                        {task.title || <span className="text-muted-foreground">Untitled task</span>}
                    </span>
                    {showPlace && <span className="block truncate text-[12px] text-muted-foreground">{place(task)}</span>}
                </span>
                {cancelled && <span className="text-[12px] text-muted-foreground">Cancelled</span>}
                {fileCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[12px] text-muted-foreground">
                        <PaperclipIcon className="size-3" />
                        {fileCount}
                    </span>
                )}
                <Assignees ids={task.assignees} />
                <Due day={task.deadline} late={isLate(task)} className="w-14 text-right" />
            </button>
        </li>
    );
}

// open tasks first, by deadline; then done, then cancelled
export function sortTasks(list: Task[]) {
    const rank = { ongoing: 0, completed: 1, cancelled: 2 };
    return [...list].sort((a, b) => rank[a.status] - rank[b.status] || (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
}

const KIND_ICON: Record<FileKind, { icon: typeof FileTextIcon; color: string }> = {
    pdf: { icon: FileTextIcon, color: "text-red-600" },
    doc: { icon: FileTextIcon, color: "text-blue-600" },
    sheet: { icon: SheetIcon, color: "text-green-700" },
    slides: { icon: PresentationIcon, color: "text-amber-600" },
    file: { icon: FileTextIcon, color: "text-muted-foreground" },
    link: { icon: Link2Icon, color: "text-muted-foreground" },
};

export function FileIcon({ kind, className }: { kind: FileKind; className?: string }) {
    const { icon: Icon, color } = KIND_ICON[kind];
    return <Icon className={cn("size-3.5 shrink-0", color, className)} />;
}

// a file as a small chip; it opens the saved URL in a new tab
export function FileChip({ file }: { file: ProjectFile }) {
    return (
        <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-secondary px-2 py-1 text-[13px] transition hover:bg-black/[0.07]">
            <FileIcon kind={file.kind} />
            <span className="min-w-0 truncate">{file.name}</span>
        </a>
    );
}

// All task creation uses the same dock, with the location from this list.
export function AddTaskLine({ milestoneId = null, deliverableId = null }: Partial<Pick<Task, "milestoneId" | "deliverableId">>) {
    const { canManage, saving, openNewTask } = useOngoing();
    if (!canManage) return null;
    return (
        <button
            type="button"
            onClick={() => openNewTask({ milestoneId, deliverableId })}
            disabled={saving}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground transition hover:bg-black/[0.03] hover:text-foreground"
        >
            <PlusIcon className="size-[18px] p-0.5" /> Add task
        </button>
    );
}

// small segmented switch, the design's pill toggle. An option's `on` colors
// it while it's picked (a task's Done in green); otherwise it's white
export function Segmented<T extends string>({ value, onChange, options, className, disabled }: {
    value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; on?: string }[]; className?: string; disabled?: boolean;
}) {
    return (
        <div role="tablist" className={cn("inline-flex max-w-full flex-wrap rounded-full bg-secondary p-1 text-[13px]", className)}>
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="tab"
                    aria-selected={value === o.value}
                    disabled={disabled}
                    onClick={() => onChange(o.value)}
                    className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-muted-foreground transition",
                        value === o.value && cn("shadow-sm", o.on ?? "bg-white text-foreground"),
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

// only show keyboard hints when a mouse or trackpad is available
export function Kbd({ className, children }: { className?: string; children: React.ReactNode }) {
    return (
        <kbd className={cn("hidden rounded-md bg-card px-1.5 py-px font-sans text-[10px] font-medium text-muted-foreground ring-1 ring-black/10 any-pointer-fine:inline", className)}>
            {children}
        </kbd>
    );
}

// a panel from the right over the page, kept mounted during its exit animation.
// On phones it opens from the bottom with a handle to swipe it closed.
export function Sheet({ open, onClose, label, tabCloses, children }: {
    open: boolean; onClose: () => void; label: string; tabCloses?: boolean; children: React.ReactNode;
}) {
    const swipe = useSwipeDown("[data-sheet-panel]", onClose);
    return (
        <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Backdrop className="fixed inset-0 z-40 bg-black/15 duration-250 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards" />
                <DialogPrimitive.Popup
                    data-sheet-panel
                    data-slot="dialog-content"
                    aria-label={label}
                    onKeyDownCapture={(e) => {
                        if (!tabCloses || e.key !== "Tab" || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
                        e.preventDefault();
                        e.stopPropagation();
                        onClose();
                    }}
                    className="fixed right-0 bottom-0 left-0 z-40 flex h-[90dvh] min-w-0 w-full flex-col wrap-anywhere rounded-t-3xl bg-card shadow-2xl duration-250 ease-out outline-none data-open:animate-in data-closed:animate-out data-closed:ease-in data-closed:fill-mode-forwards max-sm:data-open:slide-in-from-bottom max-sm:data-closed:slide-out-to-bottom sm:top-0 sm:left-auto sm:h-auto sm:max-w-lg sm:rounded-tr-none sm:rounded-bl-3xl sm:data-open:slide-in-from-right sm:data-closed:slide-out-to-right"
                >
                    <div {...swipe} className="absolute inset-x-16 top-0 z-10 hidden h-6 touch-none items-start justify-center pt-2 max-sm:pointer-coarse:flex">
                        <span aria-hidden className="h-1 w-9 rounded-full bg-black/15" />
                    </div>
                    <DialogPrimitive.Close
                        aria-label="Close"
                        aria-keyshortcuts={tabCloses ? "Escape Tab" : "Escape"}
                        title={tabCloses ? "Close (Esc or Tab)" : "Close (Esc)"}
                        className={cn("absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-secondary p-2 transition hover:bg-black/10", tabCloses && "any-pointer-fine:pl-1.5")}
                    >
                        {tabCloses && <Kbd>Esc <span className="text-muted-foreground/50">|</span> Tab</Kbd>}
                        <XIcon className="size-4" />
                    </DialogPrimitive.Close>
                    {children}
                </DialogPrimitive.Popup>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

// a finger (or pen) dragging a panel's top down: the panel (the nearest
// `panel` match) follows, and let go past CLOSE_PX or with a flick it closes;
// short of that it springs back. A mouse doesn't drag, and nothing moves until
// the finger has gone 6px, so a tap stays a tap. Spread the result on the strip
const CLOSE_PX = 96;
export function useSwipeDown(panel: string, onClose: (panel: HTMLElement) => void) {
    const drag = useRef<{ id: number; y: number; t: number; dy: number; on: boolean } | null>(null);
    const panelOf = (e: React.PointerEvent) => (e.currentTarget as HTMLElement).closest<HTMLElement>(panel);

    function end(e: React.PointerEvent, cancelled: boolean) {
        const d = drag.current;
        drag.current = null;
        const el = panelOf(e);
        if (!d?.on || !el) return;
        const flick = d.dy / Math.max(1, e.timeStamp - d.t) > 0.6;
        if (!cancelled && (d.dy > CLOSE_PX || flick)) return onClose(el);
        el.style.transform = "";
        el.animate([{ transform: `translateY(${d.dy}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    }

    return {
        onPointerDown(e: React.PointerEvent) {
            if (e.pointerType !== "mouse") drag.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0, on: false };
        },
        onPointerMove(e: React.PointerEvent) {
            const d = drag.current;
            const el = panelOf(e);
            if (!d || d.id !== e.pointerId || !el) return;
            const dy = Math.max(0, (e.clientY - d.y) / pageZoom());
            if (!d.on && dy > 6) {
                d.on = true;
                e.currentTarget.setPointerCapture(e.pointerId);
            }
            if (!d.on) return;
            d.dy = dy;
            el.style.transform = `translateY(${dy}px)`;
        },
        onPointerUp: (e: React.PointerEvent) => end(e, false),
        onPointerCancel: (e: React.PointerEvent) => end(e, true),
    };
}

// small caps heading inside a sheet
export function SheetLabel({ children, className }: { children: React.ReactNode; className?: string }) {
    return <p className={cn("mb-2 text-[12px] font-medium tracking-wide text-muted-foreground uppercase", className)}>{children}</p>;
}

export function SheetButton({ className, ...props }: React.ComponentProps<"button">) {
    return (
        <button
            type="button"
            {...props}
            className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg bg-secondary px-3 text-[13px] font-medium transition hover:bg-black/[0.07] disabled:opacity-50", className)}
        />
    );
}

// a row under a task list that opens or folds the finished ones; sits in the
// same column as the tasks' checks so it reads as part of the list
export function ShowDone({ count, open, onToggle }: { count: number; open: boolean; onToggle: () => void }) {
    if (count === 0) return null;
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] font-medium text-foreground/65 transition hover:bg-black/[0.03] hover:text-foreground"
        >
            <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-secondary">
                <ChevronDownIcon className={cn("size-3 transition", !open && "-rotate-90")} />
            </span>
            {open ? "Hide finished" : `Show ${count} finished`}
        </button>
    );
}

// a contact's name with mail and call buttons
export function Contact({ name, email, phone }: { name: string | null; email?: string | null; phone?: string | null }) {
    return (
        <div className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{name ?? "Contact"}</span>
            {email && (
                <a href={`mailto:${email}`} title={email} aria-label={`Email ${name ?? "contact"}`} className="rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                    <MailIcon className="size-3.5" />
                </a>
            )}
            {phone && (
                <a href={`tel:${phone}`} title={phone} aria-label={`Call ${name ?? "contact"}`} className="rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                    <PhoneIcon className="size-3.5" />
                </a>
            )}
        </div>
    );
}
