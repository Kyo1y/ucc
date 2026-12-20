"use client";

import { useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, FileTextIcon, Link2Icon, MailIcon, PaperclipIcon, PhoneIcon, PlusIcon, PresentationIcon, SheetIcon, XIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { addDays, fmtShort } from "@/app/hub/projects/[projectId]/_sow/dates";
import { TODAY, type FileKind, type MockFile, type Task } from "./data";
import { isLate, personName, useMock, useTaskPlace } from "./store";

// a task's check: round. A deliverable's: square, so the two never read alike
export function Check({ checked, onChange, label, square, disabled }: {
    checked: boolean; onChange: () => void; label: string; square?: boolean; disabled?: boolean;
}) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={onChange}
            className={cn(
                "flex size-[18px] shrink-0 items-center justify-center ring-1 transition disabled:opacity-40",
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
    const text = !day ? "No date" : day === TODAY ? "Today" : day === addDays(TODAY, 1) ? "Tomorrow" : fmtShort(day);
    return (
        <span className={cn("shrink-0 text-[12px] whitespace-nowrap tabular-nums", late ? "font-medium text-destructive" : day ? "text-muted-foreground" : "text-muted-foreground/50", className)}>
            {text}
        </span>
    );
}

// overlapping faces; a dashed ring when nobody has it
export function Assignees({ ids, size = 22 }: { ids: string[]; size?: number }) {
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
    const { updateTask, setOpenTaskId, files } = useMock();
    const place = useTaskPlace();
    const done = task.status === "completed";
    const cancelled = task.status === "cancelled";
    const fileCount = files.filter((f) => f.taskId === task.id).length;

    return (
        <li className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-black/[0.03]">
            <Check
                checked={done}
                disabled={cancelled}
                label={`Mark "${task.title}" ${done ? "not done" : "done"}`}
                onChange={() => updateTask(task.id, { status: done ? "ongoing" : "completed" })}
            />
            <button type="button" onClick={() => (onOpen ?? setOpenTaskId)(task.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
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
    link: { icon: Link2Icon, color: "text-muted-foreground" },
};

export function FileIcon({ kind, className }: { kind: FileKind; className?: string }) {
    const { icon: Icon, color } = KIND_ICON[kind];
    return <Icon className={cn("size-3.5 shrink-0", color, className)} />;
}

// a file as a small chip; it opens in Drive (here: a toast)
export function FileChip({ file }: { file: MockFile }) {
    const { notWired } = useMock();
    return (
        <button
            type="button"
            onClick={() => notWired(`Open "${file.name}" in Drive`)}
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-secondary px-2 py-1 text-[13px] transition hover:bg-black/[0.07]"
        >
            <FileIcon kind={file.kind} />
            <span className="truncate">{file.name}</span>
        </button>
    );
}

export function AddFileChip({ label = "Add file" }: { label?: string }) {
    const { notWired } = useMock();
    return (
        <button
            type="button"
            onClick={() => notWired("Upload or paste a link")}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] text-muted-foreground ring-1 ring-black/[0.08] ring-inset transition hover:bg-secondary hover:text-foreground"
        >
            <PlusIcon className="size-3.5" /> {label}
        </button>
    );
}

// "+ Add task" that turns into a line to type in. Enter adds and stays open
// for the next one; Esc or leaving it empty closes it
export function AddTaskLine({ onAdd, label = "Add task" }: { onAdd: (title: string) => void; label?: string }) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState("");
    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground transition hover:bg-black/[0.03] hover:text-foreground"
            >
                <PlusIcon className="size-[18px] p-0.5" /> {label}
            </button>
        );
    }
    return (
        <div className="flex items-center gap-3 px-2 py-1.5">
            <span className="size-[18px] shrink-0 rounded-full ring-1 ring-black/15" />
            <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Enter" && text.trim()) {
                        onAdd(text.trim());
                        setText("");
                    }
                    if (e.key === "Escape") {
                        setText("");
                        setOpen(false);
                    }
                }}
                onBlur={() => !text.trim() && setOpen(false)}
                placeholder="Task title, then Enter"
                className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted-foreground/60"
            />
        </div>
    );
}

// small segmented switch, the design's pill toggle. An option's `on` colors
// it while it's picked (a task's Done in green); otherwise it's white
export function Segmented<T extends string>({ value, onChange, options, className }: {
    value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; on?: string }[]; className?: string;
}) {
    return (
        <div role="tablist" className={cn("inline-flex rounded-full bg-secondary p-1 text-[13px]", className)}>
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="tab"
                    aria-selected={value === o.value}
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

// a panel from the right over the page; Esc is handled once for all of them (ongoing.tsx).
// fromBottom: on phones it's a sheet from the bottom instead, like a dock card,
// with a handle to swipe it down by. Every panel in the mock uses it
export function Sheet({ open, onClose, label, wide, fromBottom, children }: {
    open: boolean; onClose: () => void; label: string; wide?: boolean; fromBottom?: boolean; children: React.ReactNode;
}) {
    // let go far enough down: it drops the rest of the way, then closes
    const swipe = useSwipeDown("[data-sheet-panel]", (panel) => {
        panel.animate([{ transform: panel.style.transform }, { transform: "translateY(100%)" }], { duration: 150, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }).onfinish = onClose;
    });
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal aria-label={label}>
            <div className="absolute inset-0 bg-black/15 animate-in fade-in" onClick={onClose} />
            <div
                data-sheet-panel
                className={cn(
                    "absolute flex w-full flex-col bg-card shadow-2xl animate-in duration-300",
                    fromBottom
                        ? // one side per class, so the sm ones plainly win over the phone ones
                          "right-0 bottom-0 left-0 h-[90dvh] rounded-tl-3xl rounded-tr-3xl max-sm:slide-in-from-bottom-16 sm:top-0 sm:left-auto sm:h-auto sm:rounded-tr-none sm:rounded-bl-3xl sm:slide-in-from-right-8"
                        : "inset-y-0 right-0 slide-in-from-right-8 sm:rounded-l-3xl",
                    wide ? "max-w-xl" : "max-w-lg",
                    fromBottom && "max-sm:max-w-none",
                )}
            >
                {/* the strip to drag by: phones with a touch screen. Clear of the close button */}
                {fromBottom && (
                    <div {...swipe} className="absolute inset-x-16 top-0 z-10 hidden h-6 touch-none items-start justify-center pt-2 max-sm:pointer-coarse:flex">
                        <span aria-hidden className="h-1 w-9 rounded-full bg-black/15" />
                    </div>
                )}
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="absolute top-4 right-4 z-10 rounded-full bg-secondary p-2 transition hover:bg-black/10"
                >
                    <XIcon className="size-4" />
                </button>
                {children}
            </div>
        </div>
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
            const dy = Math.max(0, e.clientY - d.y);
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
export function Contact({ name, email, phone }: { name: string; email?: string; phone?: string }) {
    return (
        <div className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{name}</span>
            {email && (
                <a href={`mailto:${email}`} title={email} aria-label={`Email ${name}`} className="rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                    <MailIcon className="size-3.5" />
                </a>
            )}
            {phone && (
                <a href={`tel:${phone}`} title={phone} aria-label={`Call ${name}`} className="rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                    <PhoneIcon className="size-3.5" />
                </a>
            )}
        </div>
    );
}
