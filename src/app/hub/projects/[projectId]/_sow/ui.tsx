"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { jumpTo } from "./jump";
import { useSow } from "./context";
import type { Block } from "./checks";

// ---- saving ----

// what every server action returns
export type Result = { ok: boolean; res: unknown };
type Saved<R extends Result> = Extract<R, { ok: true }>;
export type SaveState = "idle" | "pending" | "saved";

// turns an action's error into text: a code, or the first message of a field error
export function errorText(res: unknown) {
    if (res && typeof res === "object") {
        const first = Object.values(res).flat()[0];
        return typeof first === "string" ? first : "Something went wrong.";
    }
    const MESSAGES: Record<string, string> = {
        unauthorized: "You're not allowed to do this.",
        already_in_project: "They're already on this project.",
        not_regular_member: "E-board members and alumni can't be added to projects.",
        not_in_project: "They're no longer on this project.",
        member_not_found: "That member no longer exists.",
        same_person_twice: "They already hold another position on this SOW.",
        project_not_found: "This project no longer exists.",
        sow_not_draft: "The SOW is no longer a draft, so it can't be edited.",
        sow_not_found: "This project has no SOW.",
        milestone_not_found: "That milestone no longer exists.",
        confirm_required: "This has tasks or files under it. Confirm what will be deleted first.",
        impact_changed: "Something was added or removed under it since you checked. Look again before deleting.",
        milestones_changed: "Someone else changed the milestones. Reload the page and try again.",
        invalid_timeframe: "The end date can't be before the start date.",
        deliverable_not_found: "That deliverable no longer exists.",
        deliverables_changed: "Someone else changed these deliverables. Reload the page and try again.",
        upload_incomplete: "The upload didn't finish. Try again.",
        invalid_file: "That upload isn't a PDF of 10 MB or less in this project's folder.",
        drive_error: "Google Drive didn't respond as expected. Try again.",
        sow_not_ready: "The SOW isn't marked ready.",
        sow_already_draft: "Someone already reopened this SOW. Reload the page.",
        sow_already_signed: "A signed SOW is already attached.",
        file_already_exists: "This file is already attached.",
        signed_sow_missing: "Upload the signed SOW first.",
        task_not_found: "That task no longer exists.",
        already_assigned: "That person is already assigned.",
        not_assigned: "That person is no longer assigned.",
        member_not_in_project: "That person is no longer on this project.",
        deliverable_needs_milestone: "Choose a milestone for the deliverable.",
        project_not_ongoing: "This project is no longer ongoing.",
        check_in_exists: "This week's check-in has already been sent.",
        check_in_not_found: "That check-in no longer exists.",
        client_contact_in_future: "Last client contact can't be in the future.",
        nothing_to_update: "There's nothing to save.",
        invalid_project_file: "That upload couldn't be verified in this project's folder.",
        project_confirmation_required: "Type the confirmation exactly as shown.",
    };
    return (typeof res === "string" && MESSAGES[res]) || "Something went wrong.";
}

// runs server actions for one part of the page. state drives its SaveDot:
// pending while an action is out, "saved" for a second after. A failure
// shows as a toast. save() resolves true once the action worked.
// optimistic runs inside the same transition as the action, so a
// useOptimistic value set there holds until the action is done
export function useSave() {
    const [pending, startTransition] = useTransition();
    const [saved, setSaved] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    function save<R extends Result>(action: () => Promise<R>, opts: { optimistic?: () => void; onSaved?: (r: Saved<R>) => void } = {}) {
        return new Promise<boolean>((resolve) => {
            startTransition(async () => {
                opts.optimistic?.();
                let r: R;
                try {
                    r = await action();
                } catch {
                    toast.error("Something went wrong. Try again.");
                    return resolve(false);
                }
                if (!r.ok) {
                    toast.error(errorText(r.res));
                    return resolve(false);
                }
                opts.onSaved?.(r as Saved<R>);
                setSaved(true);
                clearTimeout(timer.current);
                timer.current = setTimeout(() => setSaved(false), 1000);
                resolve(true);
            });
        });
    }

    const state: SaveState = pending ? "pending" : saved ? "saved" : "idle";
    return [state, save] as const;
}
export type Save = ReturnType<typeof useSave>[1];

// hides something right away and deletes it only once the toast goes without
// Undo, so Undo just shows it again and nothing is lost
export function removeWithUndo({ message, hide, restore, remove }: { message: string; hide: () => void; restore: () => void; remove: () => Promise<Result> }) {
    hide();
    let settled = false;
    function settle(undo: boolean) {
        // the toast can end more than one way; only the first counts
        if (settled) return;
        settled = true;
        if (undo) return restore();
        remove().then((r) => {
            if (r.ok) return;
            restore();
            toast.error(errorText(r.res));
        }).catch(() => {
            restore();
            toast.error("Something went wrong. Try again.");
        });
    }
    toast(message, {
        duration: 5000,
        action: { label: "Undo", onClick: () => settle(true) },
        // timed out, or closed or swiped away
        onAutoClose: () => settle(false),
        onDismiss: () => settle(false),
    });
}

// a green dot that glows while saving, stays a moment once saved, then
// fades. As tall as a line of the text around it, so it sits centered on it
export function SaveDot({ state, className }: { state: SaveState; className?: string }) {
    return (
        <span aria-live="polite" className={cn("flex h-[1lh] shrink-0 items-center", className)}>
            <span className="sr-only">{state === "pending" ? "Saving…" : state === "saved" ? "Saved" : ""}</span>
            <span
                aria-hidden
                className={cn(
                    "size-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_var(--color-emerald-400)] transition-opacity",
                    // quick to show, slow to go
                    state !== "idle" ? "opacity-100 duration-200" : "opacity-0 duration-700",
                    state === "pending" && "animate-pulse",
                )}
            />
        </span>
    );
}

// a quiet amber dot: "this still needs something before Mark ready"
export function NeedsDot({ show, label }: { show: boolean; label: string }) {
    if (!show) return null;
    return <span title={label} aria-label={label} className="inline-block size-1.5 shrink-0 rounded-full bg-warning" />;
}

// ---- keyboard hints ----

// Fields describe their own keys in data-hints ("↵:Next|Esc:Done"); the dock
// reads the focused element's hints and shows them, so it only ever shows
// the keys that work right now
export type Hint = [keys: string, label: string];
export function hints(...list: Hint[]) {
    return list.map(([k, l]) => `${k}:${l}`).join("|");
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <kbd className={cn("inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-black/[0.06] px-1 font-sans text-[11px] font-medium text-foreground/70", className)}>
            {children}
        </kbd>
    );
}

// ---- text fields ----

// a textarea that looks like text: grows with its content, tints on hover
// and focus. Every editable line on the page has this look
export const GHOST_FIELD =
    "-mx-1.5 field-sizing-content min-h-0 min-w-0 flex-1 resize-none rounded-md bg-transparent px-1.5 outline-none transition-colors hover:bg-black/[0.03] focus:bg-black/[0.045] placeholder:text-muted-foreground/55";

// a title is one line; line breaks (e.g. from pasted text) become spaces
export const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ");

// whether the cursor is on the first or last visual line of a field whose
// text wraps: lays the text out in a hidden copy of the field and compares
// where markers at the start, the cursor and the end land.
// ↑ on the first line and ↓ on the last leave the field
export function caretLine(el: HTMLTextAreaElement) {
    const css = getComputedStyle(el);
    const copy = document.createElement("div");
    Object.assign(copy.style, {
        position: "absolute", visibility: "hidden", top: "0", left: "-9999px",
        width: `${el.clientWidth}px`, boxSizing: "border-box", padding: css.padding,
        fontFamily: css.fontFamily, fontSize: css.fontSize, fontWeight: css.fontWeight,
        letterSpacing: css.letterSpacing, lineHeight: css.lineHeight,
        whiteSpace: "pre-wrap", overflowWrap: "break-word",
    });
    const [start, caret, end] = [0, 1, 2].map(() => document.createElement("span"));
    copy.append(start, el.value.slice(0, el.selectionStart), caret, el.value.slice(el.selectionStart), end);
    document.body.append(copy);
    const line = { first: caret.offsetTop === start.offsetTop, last: caret.offsetTop === end.offsetTop };
    copy.remove();
    return line;
}

// ↑ / ↓ with no modifier and no selection
export function isPlainArrow(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const t = e.currentTarget;
    return (e.key === "ArrowUp" || e.key === "ArrowDown") && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && t.selectionStart === t.selectionEnd;
}

type EditableTextProps = Omit<React.ComponentProps<"textarea">, "value" | "onChange" | "onBlur"> & {
    value: string; // what's saved
    multiline?: boolean; // Shift+Enter starts a new line; otherwise line breaks become spaces
    required?: boolean; // emptied, it goes back to what's saved
    onCommit: (text: string) => void; // focus left it with a change
};

// text edited where it shows: it keeps its own draft while focused and hands
// the text over when focus leaves it changed. Enter leaves it, unless the
// caller's onKeyDown already handled the key. A newly saved value shows,
// unless someone is typing in the field right then
export function EditableText({ value, multiline, required, onCommit, onKeyDown, onFocus, className, ...props }: EditableTextProps) {
    const [draft, setDraft] = useState(value);
    const [focused, setFocused] = useState(false);
    const [shownValue, setShownValue] = useState(value);
    if (value !== shownValue) {
        setShownValue(value);
        if (!focused) setDraft(value);
    }

    return (
        <textarea
            {...props}
            rows={1}
            value={draft}
            onFocus={(e) => {
                setFocused(true);
                onFocus?.(e);
            }}
            onChange={(e) => setDraft(multiline ? e.target.value : oneLine(e.target.value))}
            onKeyDown={(e) => {
                onKeyDown?.(e);
                if (e.defaultPrevented) return;
                if (e.key === "Enter" && !e.nativeEvent.isComposing && !(multiline && e.shiftKey)) {
                    e.preventDefault();
                    e.currentTarget.blur();
                }
            }}
            onBlur={() => {
                setFocused(false);
                const text = draft.trim();
                if ((!text && required) || text === value.trim()) return setDraft(value);
                setDraft(text);
                onCommit(text);
            }}
            className={cn(GHOST_FIELD, className)}
        />
    );
}

// ---- blocks ----

// once the SOW is marked ready, every block darkens except "What happens
// next", so the eye goes to the one thing left to do. Keyed off data-ready
// on the grid (group/sow). A filter, not an overlay: nothing to stack above
export const DIM_WHEN_READY = "transition-[filter] duration-300 group-data-[ready]/sow:brightness-[0.9] group-data-[ready]/sow:saturate-[0.75]";

// a cell of the grid: title row on top, content below.
// data-dim: the checklist dims it when it jumps into it.
// bright: stays lit once the SOW is ready
export function Cell({ id, title, icon, block, meta, bright, className, children }: {
    id?: string; title: string; icon: React.ReactNode; block?: Block; meta?: React.ReactNode; bright?: boolean; className?: string; children: React.ReactNode;
}) {
    return (
        <section id={id} data-dim aria-label={title} className={cn("min-w-0 bg-card p-5 text-[14px] @container", !bright && DIM_WHEN_READY, className)}>
            <BlockTitle title={title} icon={icon} block={block} meta={meta} className="mb-3" />
            {children}
        </section>
    );
}

// a block's title row: an icon that says what it is at a glance, the name,
// and whether anything in it still needs doing. Shared by the grid's cells
// and the people column, so every block reads the same way.
// compact: the narrow people column, where the status is just a count
export function BlockTitle({ title, icon, block, meta, compact, className }: {
    title: string; icon: React.ReactNode; block?: Block; meta?: React.ReactNode; compact?: boolean; className?: string;
}) {
    return (
        <header className={cn("flex h-6 items-center", compact ? "gap-1.5" : "gap-2", className)}>
            <span aria-hidden className="flex size-[22px] shrink-0 items-center justify-center rounded-md bg-secondary text-foreground/55 [&_svg]:size-[13px]">
                {icon}
            </span>
            <h2 className="min-w-0 truncate text-[12px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">{title}</h2>
            {block && <BlockStatus block={block} compact={compact} />}
            {meta && <div className="ml-auto flex shrink-0 items-center gap-2 text-[12px] text-muted-foreground">{meta}</div>}
        </header>
    );
}

// amber "2 to do" while the block has open checks (click: go to the first
// one; hover: the list), a small green check once they're all done. Only for
// whoever can edit: nobody else can act on it
function BlockStatus({ block, compact }: { block: Block; compact?: boolean }) {
    const { checks, canEdit } = useSow();
    if (!canEdit) return null;
    const mine = checks.filter((c) => c.block === block);
    const left = mine.filter((c) => !c.done);
    if (!mine.length) return null;
    if (!left.length) {
        return (
            <span title="Everything here is filled in" className="flex size-4 items-center justify-center rounded-full bg-success/15 text-success animate-in zoom-in-50 duration-200">
                <CheckIcon className="size-2.5" strokeWidth={3.5} />
            </span>
        );
    }
    return (
        <button
            type="button"
            onClick={() => jumpTo(left[0].target)}
            aria-label={`${left.length} to do`}
            title={left.map((c) => c.label).join("\n")}
            className={cn(
                "inline-flex h-5 shrink-0 items-center justify-center rounded-full bg-warning/10 text-[11px] font-semibold whitespace-nowrap text-warning tabular-nums transition hover:bg-warning/20",
                compact ? "min-w-5 px-1.5" : "px-2",
            )}
        >
            {compact ? left.length : `${left.length} to do`}
        </button>
    );
}
