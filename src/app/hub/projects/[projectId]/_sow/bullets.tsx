"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { GripVerticalIcon, XIcon } from "lucide-react";
import { Sortable, useSortableItem } from "@/components/sortable";
import { updateSowAction } from "../../actions/sow/updateSow";
import { useSow } from "./context";
import { TARGET, type BulletList } from "./checks";
import { NeedsDot, SaveDot, caretLine, hints, isPlainArrow, useSave } from "./ui";

type BulletsProps = {
    list: BulletList; // which SOW field it edits
    heading: string; // the small title over the list
    placeholder: string; // the empty last line
    className?: string;
};

// ids keep React keys and drag targets stable while the text changes
type Bullet = { id: string; text: string };
// where the cursor goes after the next render
type FocusTarget = { id: string; caret: number };
// the empty last line's id; typing there starts a new bullet
const NEW = "new";

// "- Ship the MVP" or "2. Ship the MVP" → "Ship the MVP", for lists pasted from docs or email
function stripMarker(line: string) {
    return line.replace(/^\s*(?:[-*•◦‣]|\d+[.)])\s+/, "").trim();
}

// a bullet list that edits like a doc and saves itself: Enter saves and goes
// down, Backspace on an empty bullet removes it, a pasted list splits into
// bullets, ↑/↓ move between bullets. The whole list saves at once
export function Bullets({ list, heading, placeholder, className }: BulletsProps) {
    const { projectId, sow, canEdit } = useSow();
    const items = sow[list];
    const [saveState, save] = useSave();
    const [rows, setRows] = useState<Bullet[]>(() => items.map((text, i) => ({ id: `b${i}`, text })));
    const nextId = useRef(items.length);
    // the list last sent; null after a failed save, so the next one retries
    const lastSent = useRef<string | null>(items.join("\n"));
    const fields = useRef(new Map<string, HTMLTextAreaElement>());
    const focusNext = useRef<FocusTarget | null>(null);

    function focusAt({ id, caret }: FocusTarget) {
        const el = fields.current.get(id);
        el?.focus();
        el?.setSelectionRange(caret, caret);
    }

    // move the cursor once the bullet it goes to is on screen
    useLayoutEffect(() => {
        const target = focusNext.current;
        if (!target) return;
        focusNext.current = null;
        focusAt(target);
    });

    const newBullet = (text: string): Bullet => ({ id: `b${nextId.current++}`, text });

    function change(next: Bullet[], focus?: FocusTarget) {
        if (focus) focusNext.current = focus;
        setRows(next);
    }

    // empty bullets are dropped; nothing is sent if the list didn't change
    function commit(next: Bullet[]) {
        const cleaned = next.map((b) => b.text.trim()).filter(Boolean);
        const key = cleaned.join("\n");
        if (key === lastSent.current) return;
        lastSent.current = key;
        save(() => updateSowAction({ projectId, [list]: cleaned })).then((ok) => {
            if (!ok) lastSent.current = null;
        });
    }

    // i is the bullet's place in the list; rows.length is the empty last line
    function onChange(e: React.ChangeEvent<HTMLTextAreaElement>, i: number) {
        // a bullet is one paragraph; line breaks (e.g. from dropped text) become spaces
        const text = e.target.value.replace(/\s*\n\s*/g, " ");
        if (i === rows.length) {
            const b = newBullet(text);
            return change([...rows, b], { id: b.id, caret: e.target.selectionStart });
        }
        change(rows.map((r, j) => (j === i ? { ...r, text } : r)));
    }

    function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>, i: number) {
        const { value } = e.currentTarget;
        const isNew = i === rows.length;
        // the bullet below, or the empty last line after the last bullet
        const below = rows[i + 1] ? { id: rows[i + 1].id, caret: rows[i + 1].text.length } : { id: NEW, caret: 0 };
        // Enter: save and go to the line below; the empty last line has nothing below
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            commit(rows);
            if (!isNew) focusAt(below);
            return;
        }
        // Tab: the line below, without saving. On the empty last line (and with
        // Shift) Tab moves focus as usual, so the keyboard can leave the list
        if (e.key === "Tab" && !e.shiftKey && !isNew) {
            e.preventDefault();
            return focusAt(below);
        }
        // Backspace on an empty bullet: delete it, back to the end of the one above
        if (e.key === "Backspace" && !isNew && value === "") {
            e.preventDefault();
            const prev = rows[i - 1];
            const target = prev ? { id: prev.id, caret: prev.text.length } : { id: rows[i + 1]?.id ?? NEW, caret: 0 };
            return change(rows.filter((_, j) => j !== i), target);
        }
        // ↑ / ↓: the bullet above or below; a bullet that wraps moves line by line first
        if (!isPlainArrow(e)) return;
        if (e.key === "ArrowUp" && i > 0 && caretLine(e.currentTarget).first) {
            e.preventDefault();
            return focusAt({ id: rows[i - 1].id, caret: rows[i - 1].text.length });
        }
        if (e.key === "ArrowDown" && !isNew && caretLine(e.currentTarget).last) {
            e.preventDefault();
            return focusAt(below);
        }
    }

    // pasting several lines: one bullet per line, list markers stripped
    function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>, i: number) {
        const lines = e.clipboardData.getData("text/plain").split(/\r?\n/).map(stripMarker).filter(Boolean);
        if (lines.length < 2) return; // one line: the browser pastes it as usual
        e.preventDefault();
        const { selectionStart: start, selectionEnd: end, value } = e.currentTarget;
        // the first line joins this bullet at the cursor; text after the cursor ends up after the last line
        const first = i === rows.length ? newBullet(value.slice(0, start) + lines[0]) : { ...rows[i], text: value.slice(0, start) + lines[0] };
        const added = lines.slice(1).map(newBullet);
        const last = added[added.length - 1];
        const caret = last.text.length;
        last.text += value.slice(end);
        change([...rows.slice(0, i), first, ...added, ...rows.slice(i + 1)], { id: last.id, caret });
    }

    function remove(i: number) {
        const next = rows.filter((_, j) => j !== i);
        setRows(next);
        commit(next);
    }

    function reorder(ids: string[]) {
        const next = ids.map((id) => rows.find((r) => r.id === id)!);
        setRows(next);
        commit(next);
    }

    // focus left the list (not just moved to another bullet): tidy up and save
    function onBlur(e: React.FocusEvent<HTMLDivElement>) {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        const kept = rows.filter((r) => r.text.trim());
        if (kept.length !== rows.length) setRows(kept);
        commit(kept);
    }

    const title = (
        <div className="mb-1 flex items-center gap-2 text-[13px] font-medium text-foreground/80">
            {heading}
            {canEdit && <NeedsDot show={items.length === 0} label="Needs at least one" />}
            <SaveDot state={saveState} className="ml-auto" />
        </div>
    );

    if (!canEdit) {
        return (
            <div className={className}>
                {title}
                {items.length === 0 ? (
                    <p className="py-[3px] text-muted-foreground">None yet.</p>
                ) : (
                    <ul>
                        {items.map((item, i) => (
                            <li key={i} className="flex items-start gap-2.5 py-0.5">
                                <span aria-hidden className="mt-[9px] size-[5px] shrink-0 rounded-full bg-primary/55" />
                                <span className="min-w-0 wrap-anywhere py-[3px] leading-snug">{item}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        );
    }

    function field(i: number, id: string, value: string, label: string) {
        const isNew = id === NEW;
        return (
            <textarea
                id={isNew ? TARGET.newBullet(list) : undefined}
                ref={(el) => {
                    if (el) fields.current.set(id, el);
                    return () => { fields.current.delete(id); };
                }}
                rows={1}
                value={value}
                aria-label={label}
                placeholder={isNew ? placeholder : undefined}
                data-hints={isNew
                    ? hints(["↵", "Add"], ["Esc", "Done"])
                    : hints(["↵", "Next"], ["↑↓", "Move"], ["⌫", "Delete if empty"], ["Esc", "Done"])}
                onChange={(e) => onChange(e, i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                onPaste={(e) => onPaste(e, i)}
                // grows to fit its text instead of scrolling
                className="field-sizing-content min-h-0 min-w-0 flex-1 resize-none bg-transparent py-[3px] leading-snug outline-none placeholder:text-muted-foreground/55"
            />
        );
    }

    return (
        <div className={className} onBlur={onBlur}>
            {title}
            <Sortable ids={rows.map((r) => r.id)} onReorder={reorder}>
                {/* -mx-2: the text lines up with the heading; the row's padding sits outside it */}
                <ul className="-mx-2">
                    {rows.map((r, i) => (
                        <BulletRow key={r.id} id={r.id} number={i + 1} onRemove={() => remove(i)}>
                            {field(i, r.id, r.text, `${heading}, item ${i + 1}`)}
                        </BulletRow>
                    ))}
                    {/* the checklist's "Add a … goal" lands here: the whole line glows, dot and all */}
                    <li data-flash className="flex items-start gap-2.5 rounded-md px-2 py-0.5 transition-colors focus-within:bg-black/[0.035]">
                        <span aria-hidden className="mt-[9px] size-[5px] shrink-0 rounded-full border border-muted-foreground/40" />
                        {field(rows.length, NEW, "", `${heading}, new item`)}
                    </li>
                </ul>
            </Sortable>
        </div>
    );
}

// one draggable bullet; remove and drag overlay the end of the line on hover,
// so the text keeps the full width
function BulletRow({ id, number, onRemove, children }: { id: string; number: number; onRemove: () => void; children: React.ReactNode }) {
    const { setNodeRef, style, handle } = useSortableItem(id, false);
    return (
        // an opaque background so the row stays solid while it's dragged over others
        <li
            ref={setNodeRef}
            style={style}
            className="group relative flex items-start gap-2.5 rounded-md bg-card px-2 py-0.5 transition-colors focus-within:bg-[color-mix(in_srgb,black_3.5%,white)] hover:bg-[color-mix(in_srgb,black_2%,white)]"
        >
            <span aria-hidden className="mt-[9px] size-[5px] shrink-0 rounded-full bg-primary/55" />
            {children}
            {/* always shown on touch screens, which have no hover */}
            <div className="absolute top-0.5 right-1 flex items-center rounded-md bg-inherit opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
                <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Remove item ${number}`}
                    onClick={onRemove}
                    className="rounded p-0.5 text-muted-foreground/60 hover:bg-black/[0.05] hover:text-foreground"
                >
                    <XIcon className="size-3.5" />
                </button>
                <button
                    type="button"
                    {...handle}
                    tabIndex={-1}
                    aria-label={`Drag item ${number}`}
                    className="cursor-grab touch-none rounded p-0.5 text-muted-foreground/60 hover:bg-black/[0.05] hover:text-foreground"
                >
                    <GripVerticalIcon className="size-3.5" />
                </button>
            </div>
        </li>
    );
}
