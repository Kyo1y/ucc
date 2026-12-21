"use client";

import { createContext, use, useLayoutEffect, useOptimistic, useRef, useState } from "react";
import { CalendarIcon, GripVerticalIcon, PlusIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sortable, useSortableItem } from "@/components/sortable";
import { buildTimeline } from "@/lib/timeline";
import { cn } from "@/lib/utils";
import { addMilestoneAction } from "../../actions/sow/milestones/addMilestone";
import { updateMilestoneAction } from "../../actions/sow/milestones/updateMilestone";
import { removeMilestoneAction } from "../../actions/sow/milestones/removeMilestone";
import { previewRemoveMilestoneAction } from "../../actions/sow/milestones/previewRemoveMilestone";
import { reorderMilestonesAction } from "../../actions/sow/milestones/reorderMilestones";
import { addDeliverableAction } from "../../actions/sow/deliverables/addDeliverable";
import { updateDeliverableAction } from "../../actions/sow/deliverables/updateDeliverable";
import { removeDeliverableAction } from "../../actions/sow/deliverables/removeDeliverable";
import { previewRemoveDeliverableAction } from "../../actions/sow/deliverables/previewRemoveDeliverable";
import { reorderDeliverablesAction } from "../../actions/sow/deliverables/reorderDeliverables";
import { useSow, type Deliverable, type Milestone } from "./context";
import { addDays, compactRange, dayOf, fmtShort, localDate, localDay, span, toDate, toDays } from "./dates";
import { useToday } from "./today";
import { Strip, computeDomain, type Domain, type Range, type StripItem } from "./strip";
import { EditableText, GHOST_FIELD, Kbd, SaveDot, caretLine, errorText, hints, isPlainArrow, oneLine, removeWithUndo, useSave, type Result, type Save } from "./ui";
import { ConfirmRemoval, type PreviewResult, type RemovalTarget } from "./confirm-removal";

// The timeline is a table: what (title and description) and when (dates).
// Under it, one thin strip draws the whole schedule (strip.tsx).
//
// Keys work like an outliner. Enter always goes to the next field in reading
// order: milestone title → its description → first deliverable title → its
// description → … → "add deliverable" → next milestone. So a whole SOW can be
// typed without touching the mouse:
//
//   Discovery ↵  Kickoff and interviews ↵  Kickoff meeting ↵  Agree on scope ↵
//   Interviews ↵  Six interviews ↵  ↵ (empty: done with this milestone)
//   Research ↵ …
//
// Tab / Shift+Tab on an "add" line move it between levels (a new milestone ⇄
// a deliverable of the last one), like indenting in a doc

// a deliverable with its dates as days; a milestone with its deliverables
type Row = Deliverable & Range;
type Group = Milestone & { deliverables: Row[]; span: Range | null };

function toGroups(milestones: Milestone[], deliverables: Deliverable[]): Group[] {
    return buildTimeline(milestones, deliverables).map(({ start, end, ...m }) => ({
        ...m,
        deliverables: m.deliverables.map((d) => ({ ...d, start: dayOf(d.startDate), end: dayOf(d.endDate) })),
        span: start && end ? { start: dayOf(start), end: dayOf(end) } : null,
    }));
}

// the latest end among the milestones before index i: a deliverable that
// starts before it is flagged
function prevEnd(groups: Group[], i: number) {
    return groups.slice(0, i).flatMap((m) => m.deliverables.map((d) => d.end)).sort().at(-1) ?? null;
}

// a new deliverable's dates, so a title is all it needs: right after the
// milestone's last deliverable and as long as it; in an empty milestone, a
// week right after the milestones before it, or from today
function nextDates(groups: Group[], i: number, today: string): Range {
    const last = groups[i].deliverables.at(-1);
    const length = last ? toDays(last.end) - toDays(last.start) : 6;
    const start = addDays(last?.end ?? prevEnd(groups, i) ?? addDays(today, -1), 1);
    return { start, end: addDays(start, length) };
}

// what changes optimistically: one deliverable's dates, or one milestone's order
type Patch = { id: string; dates: Range } | { milestoneId: string; ids: string[] };
function applyPatch(list: Deliverable[], p: Patch): Deliverable[] {
    if ("dates" in p) {
        return list.map((d) => (d.id === p.id ? { ...d, startDate: toDate(p.dates.start), endDate: toDate(p.dates.end) } : d));
    }
    const mine = p.ids.flatMap((id) => list.filter((d) => d.id === id));
    return [...list.filter((d) => d.milestoneId !== p.milestoneId), ...mine];
}

// one grid for every row, so titles and dates line up down the table
const ROW = "grid grid-cols-[minmax(0,1fr)_auto]";

type Nav = {
    register: (key: string) => (el: HTMLTextAreaElement | null) => void;
    go: (key: string, caret?: "start" | "end") => void;
    enter: (key: string) => void;
    move: (key: string, dir: -1 | 1) => void;
    setDates: (d: Row, r: Range, save: Save) => void;
    reorderDeliverables: (m: Group, ids: string[]) => void;
    // a block being dragged in the strip: its row's date chip follows along
    preview: (Range & { id: string }) | null;
    // the row whose calendar is open (a click on its block opens it too)
    calendarFor: string | null;
    setCalendarFor: (id: string | null) => void;
    fresh: Set<string>; // added since the page opened: they animate in
};
const NavContext = createContext<Nav | null>(null);
const useNav = () => use(NavContext)!;

export function Timeline() {
    const { projectId, milestones, deliverables, canEdit } = useSow();
    const today = useToday();
    // reorders and dates changed in the strip
    const [saveState, save] = useSave();
    // adding a milestone or a deliverable
    const [addState, saveAdd] = useSave();
    // the new order or dates show right away; they fall back to the server's
    // data once the save ends, which then holds them (or not, if it failed)
    const [shownMilestones, setMilestoneOrder] = useOptimistic(milestones);
    const [shownDeliverables, patchDeliverables] = useOptimistic(deliverables, applyPatch);
    // removed, but Undo is still possible: hidden until then
    const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
    // a removal waiting on the typed confirm
    const [removal, setRemoval] = useState<RemovalTarget | null>(null);
    const groups = toGroups(shownMilestones.filter((m) => !hidden.has(m.id)), shownDeliverables.filter((d) => !hidden.has(d.id)));

    // which milestone's "add deliverable" line is open; an empty milestone always shows its own
    const [openDraft, setOpenDraft] = useState<string | null>(null);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    // while a block is dragged the scale holds still, or it would run from the pointer
    const [frozen, setFrozen] = useState<Domain | null>(null);
    const [preview, setPreview] = useState<Nav["preview"]>(null);
    const [calendarFor, setCalendarFor] = useState<string | null>(null);
    const [, rerender] = useState(0);
    const fields = useRef(new Map<string, HTMLTextAreaElement>());
    const focusNext = useRef<{ key: string; caret: "start" | "end" } | null>(null);
    const [fresh] = useState(() => new Set<string>());

    const draftShown = (m: Group) => canEdit && (openDraft === m.id || m.deliverables.length === 0);
    // an "add" line with text shows a ghost block in the strip where the new deliverable will land
    const ghosts: StripItem[] = today
        ? groups.flatMap((m, i) => draftShown(m) && drafts[m.id]?.trim()
            ? [{ id: `ghost-${m.id}`, ghost: true, number: i + 1, title: "", tone: "primary" as const, ...nextDates(groups, i, today) }]
            : [])
        : [];
    const items: StripItem[] = [
        ...groups.flatMap((m, i) => {
            const prev = prevEnd(groups, i);
            return m.deliverables.map((d) => ({
                id: d.id,
                start: d.start,
                end: d.end,
                preview: preview?.id === d.id ? preview : undefined,
                number: i + 1,
                title: d.title,
                tone: prev && d.start < prev ? "warning" as const : i === groups.length - 1 ? "gold" as const : "primary" as const,
            }));
        }),
        ...ghosts,
    ];
    const domain = frozen ?? computeDomain(items);

    // the field may not exist yet (a draft opening, a row still being added
    // on the server): this focuses it once it's rendered
    useLayoutEffect(() => {
        const t = focusNext.current;
        if (!t) return;
        const el = fields.current.get(t.key);
        if (!el) return;
        focusNext.current = null;
        el.focus();
        const at = t.caret === "end" ? el.value.length : 0;
        el.setSelectionRange(at, at);
        el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });

    function go(key: string, caret: "start" | "end" = "end") {
        focusNext.current = { key, caret };
        rerender((n) => n + 1);
    }

    // every field in reading order; each milestone ends with its "add" line,
    // which opens when Enter reaches it
    function sequence() {
        const seq: string[] = [];
        for (const m of groups) {
            seq.push(`${m.id}-title`, `${m.id}-desc`);
            for (const d of m.deliverables) seq.push(`${d.id}-title`, `${d.id}-desc`);
            seq.push(`draft-${m.id}`);
        }
        seq.push("draft-milestone");
        return seq;
    }
    // only the lines ↑/↓ stop on: titles and open "add" lines
    function lines() {
        const out: string[] = [];
        for (const m of groups) {
            out.push(`${m.id}-title`);
            for (const d of m.deliverables) out.push(`${d.id}-title`);
            if (draftShown(m)) out.push(`draft-${m.id}`);
        }
        out.push("draft-milestone");
        return out;
    }

    function openAndGo(key: string, caret: "start" | "end" = "end") {
        setOpenDraft(key.startsWith("draft-") && key !== "draft-milestone" ? key.slice("draft-".length) : null);
        go(key, caret);
    }

    // Enter: the next field in reading order
    function enter(key: string) {
        const seq = sequence();
        const next = seq[seq.indexOf(key) + 1];
        if (next) openAndGo(next);
    }

    // ↑ / ↓ between lines; from a description, ↑ goes to its own title
    function move(key: string, dir: -1 | 1) {
        const base = key.replace(/-desc$/, "-title");
        if (base !== key && dir === -1) return go(base);
        const all = lines();
        const next = all[all.indexOf(base) + dir];
        if (next) openAndGo(next);
    }

    // ---- changes ----

    function addMilestone(title: string) {
        saveAdd(() => addMilestoneAction({ projectId, title }), {
            onSaved: ({ res }) => {
                fresh.add(res.id);
                setDrafts((d) => ({ ...d, milestone: "" }));
                // a milestone needs a description before it's ready, so that's where the cursor goes
                go(`${res.id}-desc`);
            },
        });
    }

    function addDeliverable(i: number, title: string) {
        const m = groups[i];
        // today is only unknown while rendering on the server, never in a key press
        const dates = nextDates(groups, i, today ?? localDay(new Date()));
        saveAdd(() => addDeliverableAction({ projectId, milestoneId: m.id, title, startDate: dates.start, endDate: dates.end }), {
            onSaved: ({ res }) => {
                fresh.add(res.id);
                setDrafts((d) => ({ ...d, [m.id]: "" }));
                setOpenDraft(null);
                go(`${res.id}-desc`);
            },
        });
    }

    function hide(id: string) {
        setHidden((h) => new Set(h).add(id));
    }
    function restore(id: string) {
        setHidden((h) => {
            const next = new Set(h);
            next.delete(id);
            return next;
        });
    }

    // Hidden at once; the preview then decides. Nothing under it but
    // deliverables (any draft): the Undo toast. Tasks or files under it (a
    // reopened SOW): it comes back and the typed confirm opens instead
    function startRemoval(id: string, r: {
        kind: RemovalTarget["kind"];
        title: string;
        message: string;
        preview: () => Promise<PreviewResult>;
        remove: (token?: string) => Promise<Result>;
    }) {
        hide(id);
        r.preview().then((p) => {
            if (!p.ok) {
                restore(id);
                return void toast.error(errorText(p.res));
            }
            if (!p.res.confirm) {
                return removeWithUndo({ message: r.message, hide: () => hide(id), restore: () => restore(id), remove: () => r.remove() });
            }
            restore(id);
            setRemoval({ kind: r.kind, title: r.title, preview: p.res, refresh: r.preview, remove: r.remove });
        }, () => {
            // the request itself failed (offline, server down)
            restore(id);
            toast.error("Something went wrong. Try again.");
        });
    }

    function removeMilestone(m: Group, focusAfter?: string) {
        const count = m.deliverables.length;
        if (focusAfter) go(focusAfter);
        startRemoval(m.id, {
            kind: "milestone",
            title: m.title,
            message: `${m.title} removed${count ? ` with ${count} ${count === 1 ? "deliverable" : "deliverables"}` : ""}`,
            preview: () => previewRemoveMilestoneAction({ projectId, id: m.id }),
            // also removes its deliverables
            remove: (token) => removeMilestoneAction({ projectId, id: m.id, token }),
        });
    }

    function removeDeliverable(d: Row, focusAfter?: string) {
        if (focusAfter) go(focusAfter);
        startRemoval(d.id, {
            kind: "deliverable",
            title: d.title,
            message: `${d.title} removed`,
            preview: () => previewRemoveDeliverableAction({ projectId, milestoneId: d.milestoneId, id: d.id }),
            remove: (token) => removeDeliverableAction({ projectId, milestoneId: d.milestoneId, id: d.id, token }),
        });
    }

    function reorderMilestones(ids: string[]) {
        // the server takes every id, so hidden ones (waiting on Undo) go at the end
        const all = [...ids, ...milestones.filter((m) => hidden.has(m.id)).map((m) => m.id)];
        save(() => reorderMilestonesAction({ projectId, ids: all }), {
            optimistic: () => setMilestoneOrder(all.flatMap((id) => milestones.filter((m) => m.id === id))),
        });
    }

    function reorderDeliverables(m: Group, ids: string[]) {
        const all = [...ids, ...deliverables.filter((d) => d.milestoneId === m.id && hidden.has(d.id)).map((d) => d.id)];
        save(() => reorderDeliverablesAction({ projectId, milestoneId: m.id, ids: all }), {
            optimistic: () => patchDeliverables({ milestoneId: m.id, ids: all }),
        });
    }

    // ⌥↑ / ⌥↓: move a milestone among milestones
    function shiftMilestone(i: number, dir: -1 | 1) {
        const j = i + dir;
        if (j < 0 || j >= groups.length) return;
        const ids = groups.map((m) => m.id);
        [ids[i], ids[j]] = [ids[j], ids[i]];
        reorderMilestones(ids);
        go(`${ids[j]}-title`);
    }

    // ⌥↑ / ⌥↓: move a deliverable within its milestone
    function shiftDeliverable(m: Group, di: number, dir: -1 | 1) {
        const dj = di + dir;
        if (dj < 0 || dj >= m.deliverables.length) return;
        const ids = m.deliverables.map((d) => d.id);
        [ids[di], ids[dj]] = [ids[dj], ids[di]];
        reorderDeliverables(m, ids);
        go(`${ids[dj]}-title`);
    }

    function setDates(d: Row, r: Range, via: Save) {
        if (r.start === d.start && r.end === d.end) return;
        via(() => updateDeliverableAction({ projectId, milestoneId: d.milestoneId, id: d.id, startDate: r.start, endDate: r.end }), {
            optimistic: () => patchDeliverables({ id: d.id, dates: r }),
        });
    }

    const rowOf = (id: string) => groups.flatMap((m) => m.deliverables).find((d) => d.id === id);

    function openCalendar(id: string) {
        document.getElementById(`row-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        if (canEdit) setCalendarFor(id);
    }

    const nav: Nav = {
        register: (key) => (el) => {
            if (el) fields.current.set(key, el);
            else fields.current.delete(key);
        },
        go,
        enter,
        move,
        setDates,
        reorderDeliverables,
        preview,
        calendarFor,
        setCalendarFor,
        fresh,
    };

    const deliverableCount = groups.reduce((n, m) => n + m.deliverables.length, 0);
    const adding = addState === "pending";

    return (
        <NavContext value={nav}>
            <div className="-mx-5">
                {groups.length === 0 && !canEdit && <p className="px-5 pb-5 text-muted-foreground">No milestones yet.</p>}
                <Sortable ids={groups.map((m) => m.id)} onReorder={reorderMilestones}>
                    <ol aria-label="Milestones">
                        {groups.map((m, i) => (
                            <MilestoneGroup
                                key={m.id}
                                milestone={m}
                                number={i + 1}
                                isFinal={i === groups.length - 1}
                                prevEnd={prevEnd(groups, i)}
                                draftShown={draftShown(m)}
                                draft={drafts[m.id] ?? ""}
                                adding={adding}
                                onDraft={(t) => setDrafts((d) => ({ ...d, [m.id]: t }))}
                                onCloseDraft={() => setOpenDraft((o) => (o === m.id ? null : o))}
                                onOpenDraft={() => openAndGo(`draft-${m.id}`)}
                                actions={{
                                    addDeliverable: (t) => addDeliverable(i, t),
                                    removeMilestone: (focusAfter) => removeMilestone(m, focusAfter),
                                    removeDeliverable,
                                    shiftMilestone: (dir) => shiftMilestone(i, dir),
                                    shiftDeliverable: (di, dir) => shiftDeliverable(m, di, dir),
                                    // Shift+Tab on the last milestone's "add" line: make it a new milestone instead
                                    outdent: i === groups.length - 1
                                        ? (text) => {
                                            setDrafts((d) => ({ ...d, [m.id]: "", milestone: text }));
                                            setOpenDraft(null);
                                            go("draft-milestone");
                                        }
                                        : undefined,
                                    lines,
                                }}
                            />
                        ))}
                    </ol>
                </Sortable>
                {canEdit && (
                    <MilestoneDraft
                        value={drafts.milestone ?? ""}
                        adding={adding}
                        onChange={(t) => setDrafts((d) => ({ ...d, milestone: t }))}
                        onAdd={addMilestone}
                        // Tab: make it a deliverable of the last milestone, text and all
                        onIndent={groups.length > 0
                            ? (text) => {
                                const last = groups.at(-1)!;
                                setDrafts((d) => ({ ...d, milestone: "", [last.id]: text }));
                                openAndGo(`draft-${last.id}`);
                            }
                            : undefined}
                        onUp={() => move("draft-milestone", -1)}
                    />
                )}
                <Strip
                    items={items}
                    domain={domain}
                    today={today}
                    canEdit={canEdit}
                    saveState={saveState}
                    onFreeze={setFrozen}
                    onPreview={(id, r) => setPreview(r && { id, ...r })}
                    onCommit={(id, r) => {
                        const d = rowOf(id);
                        if (d) setDates(d, r, save);
                    }}
                    onOpen={openCalendar}
                />
            </div>
            <span className="sr-only" aria-live="polite">{`${groups.length} milestones, ${deliverableCount} deliverables`}</span>
            <ConfirmRemoval target={removal} onClose={() => setRemoval(null)} />
        </NavContext>
    );
}

type GroupActions = {
    addDeliverable: (title: string) => void;
    removeMilestone: (focusAfter?: string) => void;
    removeDeliverable: (d: Row, focusAfter?: string) => void;
    shiftMilestone: (dir: -1 | 1) => void;
    shiftDeliverable: (index: number, dir: -1 | 1) => void;
    outdent?: (text: string) => void;
    lines: () => string[];
};

type GroupProps = {
    milestone: Group;
    number: number;
    isFinal: boolean;
    prevEnd: string | null;
    draftShown: boolean;
    draft: string;
    adding: boolean;
    onDraft: (t: string) => void;
    onCloseDraft: () => void;
    onOpenDraft: () => void;
    actions: GroupActions;
};

function MilestoneGroup({ milestone: m, number, isFinal, prevEnd, draftShown, draft, adding, onDraft, onCloseDraft, onOpenDraft, actions }: GroupProps) {
    const nav = useNav();
    const { canEdit } = useSow();
    const { setNodeRef, style, handle } = useSortableItem(m.id, !canEdit);

    return (
        // data-dim: the checklist dims just this milestone when it jumps into it
        <li
            ref={setNodeRef}
            data-dim
            style={style}
            className={cn("group/m relative border-b border-black/[0.05] bg-card", nav.fresh.has(m.id) && "animate-in fade-in slide-in-from-top-1 duration-300")}
        >
            {/* the rail: from the milestone's node down through its deliverables */}
            <span aria-hidden className={cn("absolute top-9 left-[31px] w-px bg-black/[0.07]", draftShown ? "bottom-4" : canEdit ? "bottom-11" : "bottom-5")} />

            <MilestoneRow milestone={m} number={number} isFinal={isFinal} handle={handle} onAddDeliverable={onOpenDraft} actions={actions} />

            <Sortable ids={m.deliverables.map((d) => d.id)} onReorder={(ids) => nav.reorderDeliverables(m, ids)}>
                <ol aria-label={`${m.title} deliverables`}>
                    {m.deliverables.map((d, i) => (
                        <DeliverableRow
                            key={d.id}
                            deliverable={d}
                            isFinal={isFinal}
                            prevEnd={prevEnd}
                            onRemove={(focusAfter) => actions.removeDeliverable(d, focusAfter)}
                            onShift={(dir) => actions.shiftDeliverable(i, dir)}
                            prevKey={i === 0 ? `${m.id}-desc` : `${m.deliverables[i - 1].id}-desc`}
                        />
                    ))}
                </ol>
            </Sortable>

            {draftShown && (
                <DeliverableDraft
                    milestone={m}
                    value={draft}
                    adding={adding}
                    onChange={onDraft}
                    onAdd={actions.addDeliverable}
                    onClose={onCloseDraft}
                    onOutdent={actions.outdent}
                />
            )}
            {canEdit && !draftShown && <AddDeliverableHint title={m.title} onOpen={onOpenDraft} />}
            <div className="h-2" />
        </li>
    );
}

// a milestone's node on the rail: its number, or a gold diamond for the final one
function Node({ number, isFinal }: { number: number; isFinal: boolean }) {
    if (isFinal) {
        return (
            <span aria-hidden className="relative z-[1] flex size-6 shrink-0 items-center justify-center">
                <span className="size-3.5 rotate-45 rounded-[3px] bg-gold ring-[3px] ring-card" />
            </span>
        );
    }
    return (
        <span aria-hidden className="relative z-[1] flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-primary tabular-nums ring-[3px] ring-card">
            {number}
        </span>
    );
}

// ↑ / ↓ past the first or last line of a field: the line above or below
function arrowOut(e: React.KeyboardEvent<HTMLTextAreaElement>, key: string, nav: Nav) {
    if (!isPlainArrow(e)) return;
    const line = caretLine(e.currentTarget);
    if ((e.key === "ArrowUp" && line.first) || (e.key === "ArrowDown" && line.last)) {
        e.preventDefault();
        nav.move(key, e.key === "ArrowUp" ? -1 : 1);
    }
}

// Enter / ↑ / ↓ in a description. Shift+Enter is a new line
function onDescriptionKey(e: React.KeyboardEvent<HTMLTextAreaElement>, key: string, nav: Nav) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
        e.preventDefault();
        return nav.enter(key);
    }
    arrowOut(e, key, nav);
}

const TITLE_HINTS = hints(["↵", "Description"], ["↑↓", "Lines"], ["⌥↑↓", "Reorder"], ["⌫", "Delete if empty"]);
const DESC_HINTS = hints(["↵", "Next"], ["⇧↵", "New line"], ["↑", "Title"], ["Esc", "Done"]);

type RowProps = {
    milestone: Group;
    number: number;
    isFinal: boolean;
    handle: ReturnType<typeof useSortableItem>["handle"];
    onAddDeliverable: () => void;
    actions: GroupActions;
};

function MilestoneRow({ milestone: m, number, isFinal, handle, onAddDeliverable, actions }: RowProps) {
    const nav = useNav();
    const { projectId, canEdit } = useSow();
    const [saveState, save] = useSave();
    const titleKey = `${m.id}-title`;
    const descKey = `${m.id}-desc`;

    function onTitleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            return nav.enter(titleKey);
        }
        if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            return actions.shiftMilestone(e.key === "ArrowUp" ? -1 : 1);
        }
        // Backspace in an empty title: delete, but only a milestone with nothing in it
        if (e.key === "Backspace" && e.currentTarget.value === "" && m.deliverables.length === 0) {
            e.preventDefault();
            const all = actions.lines();
            const at = all.indexOf(titleKey);
            return actions.removeMilestone(all[at - 1] ?? all[at + 1]);
        }
        arrowOut(e, titleKey, nav);
    }

    return (
        <div className={cn(ROW, "group/mr relative px-5 pt-3.5 pb-1")}>
            {canEdit && <GripHandle handle={handle} label={`Drag ${m.title}`} row="mr" className="top-4" />}
            <div className="flex min-w-0 gap-3">
                <Node number={number} isFinal={isFinal} />
                <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                        {canEdit ? (
                            <EditableText
                                id={`field-${titleKey}`}
                                ref={nav.register(titleKey)}
                                value={m.title}
                                required
                                aria-label="Milestone title"
                                placeholder="Milestone title"
                                data-hints={TITLE_HINTS}
                                onKeyDown={onTitleKey}
                                onCommit={(title) => save(() => updateMilestoneAction({ projectId, id: m.id, title }))}
                                className="text-[15px] leading-6 font-semibold tracking-[-0.01em]"
                            />
                        ) : (
                            <h3 className="min-w-0 flex-1 wrap-anywhere text-[15px] leading-6 font-semibold tracking-[-0.01em]">{m.title}</h3>
                        )}
                        {isFinal && <span className="mt-[3px] shrink-0 rounded-full bg-gold/10 px-2 py-px text-[11px] font-medium text-gold">Final</span>}
                        <SaveDot state={saveState} className="leading-6" />
                        {/* row actions: on hover or while editing the row; always on touch */}
                        {canEdit && (
                            <div className="flex shrink-0 items-center opacity-0 transition-opacity group-focus-within/mr:opacity-100 group-hover/mr:opacity-100 pointer-coarse:opacity-100">
                                <IconButton label={`Add a deliverable to ${m.title}`} onClick={onAddDeliverable}>
                                    <PlusIcon />
                                </IconButton>
                                <IconButton label={`Remove ${m.title}`} onClick={() => actions.removeMilestone()}>
                                    <XIcon />
                                </IconButton>
                            </div>
                        )}
                    </div>
                    {canEdit ? (
                        <EditableText
                            id={`field-${descKey}`}
                            ref={nav.register(descKey)}
                            value={m.description}
                            multiline
                            aria-label={`${m.title} description`}
                            placeholder="What this milestone is for (needed)"
                            data-hints={DESC_HINTS}
                            onKeyDown={(e) => onDescriptionKey(e, descKey, nav)}
                            onCommit={(description) => save(() => updateMilestoneAction({ projectId, id: m.id, description }))}
                            className="mt-0.5 block w-full text-[13.5px] leading-5 text-foreground/65 placeholder:text-warning/75"
                        />
                    ) : (
                        m.description && <p className="mt-0.5 whitespace-pre-line wrap-anywhere text-[13.5px] leading-5 text-foreground/65">{m.description}</p>
                    )}
                </div>
            </div>
            {/* milestone dates come from its deliverables: shown, not edited */}
            <div className="pt-[3px] pr-1 pl-3 text-right text-[12.5px] leading-5 text-muted-foreground tabular-nums">
                {m.span ? (
                    <>
                        <p className="font-medium text-foreground/70">{compactRange(m.span.start, m.span.end)}</p>
                        <p className="text-[11.5px]">{span(m.span.start, m.span.end)}</p>
                    </>
                ) : (
                    <p className={cn("flex items-center justify-end gap-1 text-[12px] whitespace-nowrap", canEdit && "text-warning")}>
                        {canEdit && <TriangleAlertIcon className="size-3" />} No deliverables
                    </p>
                )}
            </div>
        </div>
    );
}

type DeliverableRowProps = {
    deliverable: Row;
    isFinal: boolean;
    prevEnd: string | null;
    onRemove: (focusAfter?: string) => void;
    onShift: (dir: -1 | 1) => void;
    prevKey: string; // where the cursor goes if this row is deleted from the keyboard
};

function DeliverableRow({ deliverable: d, isFinal, prevEnd, onRemove, onShift, prevKey }: DeliverableRowProps) {
    const nav = useNav();
    const { projectId, canEdit } = useSow();
    const { setNodeRef, style, handle } = useSortableItem(d.id, !canEdit);
    const [saveState, save] = useSave();
    const ids = { projectId, milestoneId: d.milestoneId, id: d.id };
    const titleKey = `${d.id}-title`;
    const descKey = `${d.id}-desc`;
    // while its block is dragged in the strip, the chip follows along
    const shown = nav.preview?.id === d.id ? nav.preview : d;
    // milestones run in order, so this one shouldn't start before the ones before it end
    const overlap = canEdit && prevEnd && shown.start < prevEnd ? `Starts before the previous milestone ends (${fmtShort(prevEnd)})` : undefined;

    function onTitleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            return nav.enter(titleKey);
        }
        if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            return onShift(e.key === "ArrowUp" ? -1 : 1);
        }
        if (e.key === "Backspace" && e.currentTarget.value === "") {
            e.preventDefault();
            return onRemove(prevKey);
        }
        arrowOut(e, titleKey, nav);
    }

    return (
        <li
            ref={setNodeRef}
            id={`row-${d.id}`}
            style={style}
            className={cn(
                ROW,
                "group/d relative bg-card px-5 transition-colors",
                canEdit && "hover:bg-[color-mix(in_srgb,black_1.5%,white)] focus-within:bg-[color-mix(in_srgb,black_2.5%,white)]",
                nav.fresh.has(d.id) && "animate-in fade-in slide-in-from-top-1 duration-300",
            )}
        >
            {canEdit && <GripHandle handle={handle} label={`Drag ${d.title}`} row="d" className="top-2" />}
            <div className="flex min-w-0 gap-3 py-1.5">
                {/* a small stop on the milestone's rail */}
                <span aria-hidden className="relative z-[1] flex w-6 shrink-0 justify-center pt-[9px]">
                    <span className={cn("size-[7px] rounded-full ring-[3px] ring-card", isFinal ? "bg-gold/70" : "bg-primary/45")} />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                        {canEdit ? (
                            <EditableText
                                id={`field-${titleKey}`}
                                ref={nav.register(titleKey)}
                                value={d.title}
                                required
                                aria-label="Deliverable title"
                                placeholder="Deliverable title"
                                data-hints={TITLE_HINTS}
                                onKeyDown={onTitleKey}
                                onCommit={(title) => save(() => updateDeliverableAction({ ...ids, title }))}
                                className="text-[14px] leading-6 font-medium"
                            />
                        ) : (
                            <p className="min-w-0 flex-1 wrap-anywhere text-[14px] leading-6 font-medium">{d.title}</p>
                        )}
                        <SaveDot state={saveState} className="leading-6" />
                        {canEdit && (
                            <div className="flex shrink-0 items-center opacity-0 transition-opacity group-focus-within/d:opacity-100 group-hover/d:opacity-100 pointer-coarse:opacity-100">
                                <IconButton label={`Remove ${d.title}`} onClick={() => onRemove()}>
                                    <XIcon />
                                </IconButton>
                            </div>
                        )}
                    </div>
                    {canEdit ? (
                        <EditableText
                            id={`field-${descKey}`}
                            ref={nav.register(descKey)}
                            value={d.description}
                            multiline
                            aria-label={`${d.title} description`}
                            placeholder="Add a description (needed)"
                            data-hints={DESC_HINTS}
                            onKeyDown={(e) => onDescriptionKey(e, descKey, nav)}
                            onCommit={(description) => save(() => updateDeliverableAction({ ...ids, description }))}
                            className="block w-full text-[13px] leading-5 text-muted-foreground placeholder:text-warning/70"
                        />
                    ) : (
                        d.description && <p className="whitespace-pre-line wrap-anywhere text-[13px] leading-5 text-muted-foreground">{d.description}</p>
                    )}
                </div>
            </div>
            <div className="py-1.5 pl-3 text-right">
                {canEdit ? (
                    <DateChip
                        start={shown.start}
                        end={shown.end}
                        warning={overlap}
                        open={nav.calendarFor === d.id}
                        onOpenChange={(o) => nav.setCalendarFor(o ? d.id : null)}
                        onPick={(r) => nav.setDates(d, r, save)}
                    />
                ) : (
                    <span className="inline-flex h-6 items-center text-[12.5px] whitespace-nowrap text-foreground/70 tabular-nums">{compactRange(d.start, d.end)}</span>
                )}
            </div>
        </li>
    );
}

// the dates as a chip that opens a calendar: pick the first day, then the
// last (either order works). It also opens from a click on the strip's block
function DateChip({ start, end, warning, open, onOpenChange, onPick }: {
    start: string; end: string; warning?: string; open: boolean;
    onOpenChange: (o: boolean) => void; onPick: (r: Range) => void;
}) {
    // the first day picked, while waiting for the last
    const [first, setFirst] = useState<Date | null>(null);
    const from = localDate(start);
    const to = localDate(end);

    function change(o: boolean) {
        onOpenChange(o);
        if (!o) setFirst(null);
    }
    function pick(day: Date) {
        if (!first) return setFirst(day);
        const [a, b] = day < first ? [day, first] : [first, day];
        change(false);
        onPick({ start: localDay(a), end: localDay(b) });
    }

    return (
        // modal: the page can't scroll while the calendar is open
        <Popover open={open} onOpenChange={change} modal>
            <PopoverTrigger
                aria-label={`Dates: ${compactRange(start, end)}${warning ? `. ${warning}` : ""}. Change`}
                title={warning}
                className={cn(
                    "-ml-2 inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[12.5px] whitespace-nowrap tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    warning ? "bg-warning/10 text-warning hover:bg-warning/15" : "text-foreground/70 hover:bg-black/[0.04] hover:text-foreground",
                )}
            >
                {warning ? <TriangleAlertIcon className="size-3" /> : <CalendarIcon className="size-3 text-muted-foreground/70" />}
                {compactRange(start, end)}
            </PopoverTrigger>
            <PopoverContent align="end" initialFocus={false}>
                <div className="flex items-center justify-between px-2 pt-1 text-[12px]">
                    <span className="font-medium text-muted-foreground">{first ? "Now the last day" : "Pick the first day"}</span>
                    <span className="text-muted-foreground/70 tabular-nums">{span(start, end)}</span>
                </div>
                <Calendar
                    autoFocus
                    mode="range"
                    selected={first ? { from: first, to: undefined } : { from, to }}
                    defaultMonth={from}
                    // the library's own range logic is skipped: two clicks, first and last day
                    onSelect={(_, day) => pick(day)}
                    // days between the first and last: a light fill, not the full garnet
                    classNames={{ range_middle: "[&>button]:bg-accent! [&>button]:text-primary!" }}
                />
                {warning && (
                    <p className="flex max-w-64 items-center gap-1.5 px-2 pb-1 text-[12px] font-medium text-warning">
                        <TriangleAlertIcon className="size-3.5 shrink-0" /> {warning}
                    </p>
                )}
            </PopoverContent>
        </Popover>
    );
}

type DraftProps = {
    milestone: Group;
    value: string;
    adding: boolean; // an add is saving: the line waits
    onChange: (t: string) => void;
    onAdd: (title: string) => void;
    onClose: () => void;
    onOutdent?: (text: string) => void; // only on the last milestone
};

// "Add deliverable": appears under a milestone when Enter reaches it, the +
// button is pressed, or the milestone is still empty. A ghost block in the
// strip shows where the new deliverable will land before it's added
function DeliverableDraft({ milestone: m, value, adding, onChange, onAdd, onClose, onOutdent }: DraftProps) {
    const nav = useNav();
    const key = `draft-${m.id}`;
    const outdent: [string, string][] = onOutdent ? [["⇧⇥", value.trim() ? "Make it a milestone" : "New milestone"]] : [];

    function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (adding) return;
            // empty: this milestone is done, on to the next one
            if (!value.trim()) {
                onClose();
                return nav.enter(key);
            }
            return onAdd(value.trim());
        }
        if (e.key === "Tab" && e.shiftKey && onOutdent) {
            e.preventDefault();
            return onOutdent(value);
        }
        if (e.key === "Escape") {
            onChange("");
            onClose();
            return;
        }
        if (e.key === "Backspace" && value === "" && m.deliverables.length > 0) {
            e.preventDefault();
            onClose();
            return nav.go(`${m.deliverables.at(-1)!.id}-desc`);
        }
        if (isPlainArrow(e)) {
            e.preventDefault();
            nav.move(key, e.key === "ArrowUp" ? -1 : 1);
        }
    }

    return (
        <div className={cn(ROW, "px-5 animate-in fade-in duration-200")}>
            <div className="flex min-w-0 gap-3 py-1.5">
                <span aria-hidden className="relative z-[1] flex w-6 shrink-0 justify-center pt-[9px]">
                    <span className="size-[7px] rounded-full border border-dashed border-muted-foreground/50 bg-card ring-[3px] ring-card" />
                </span>
                <textarea
                    id={`field-${key}`}
                    ref={nav.register(key)}
                    rows={1}
                    value={value}
                    readOnly={adding}
                    aria-label={`New deliverable in ${m.title}`}
                    placeholder={m.deliverables.length ? "Add deliverable" : "Add the first deliverable"}
                    data-hints={value.trim()
                        ? hints(["↵", "Add deliverable"], ...outdent, ["Esc", "Cancel"])
                        : hints(["↵", "Done with milestone"], ...outdent, ["⌫", "Back"])}
                    onChange={(e) => onChange(oneLine(e.target.value))}
                    onKeyDown={onKeyDown}
                    onBlur={() => !value.trim() && onClose()}
                    className={cn(GHOST_FIELD, "text-[14px] leading-6 font-medium placeholder:font-normal")}
                />
            </div>
            <AddingHint value={value} adding={adding} className="py-1.5" />
        </div>
    );
}

// "↵ to add" while there's text to add; the save dot while it's being added
function AddingHint({ value, adding, className }: { value: string; adding: boolean; className?: string }) {
    return (
        <div className={cn("flex items-center pl-3", className)}>
            {adding && value.trim() ? (
                <SaveDot state="pending" className="leading-6" />
            ) : (
                value.trim() && (
                    <span className="flex items-center gap-1 text-[11.5px] text-muted-foreground animate-in fade-in">
                        <Kbd>↵</Kbd> to add
                    </span>
                )
            )}
        </div>
    );
}

// the line under a milestone's last deliverable. Hovering the milestone shows
// a faint "Add deliverable" there; hovering the line itself makes it look like
// the field it turns into, and a click opens that field with the cursor in it.
// Out of the tab order: from the keyboard, Enter already reaches the field
function AddDeliverableHint({ title, onOpen }: { title: string; onOpen: () => void }) {
    // same height and text position as the field, so nothing moves when it opens
    return (
        <button type="button" tabIndex={-1} onClick={onOpen} aria-label={`Add a deliverable to ${title}`} className={cn(ROW, "group/add w-full cursor-text px-5 text-left")}>
            <span className="flex min-w-0 items-center gap-3 py-1.5">
                <span aria-hidden className="flex w-6 shrink-0 justify-center">
                    <span className="size-[7px] rounded-full border border-dashed border-muted-foreground/60 opacity-0 transition group-hover/m:opacity-70 group-hover/add:opacity-100" />
                </span>
                <span className="-mx-1.5 flex h-6 min-w-0 flex-1 items-center rounded-md px-1.5 text-[14px] text-muted-foreground/60 opacity-0 transition group-hover/m:opacity-100 group-hover/add:bg-black/[0.04] group-hover/add:text-muted-foreground">
                    Add deliverable
                </span>
            </span>
        </button>
    );
}

// "Add milestone", at the end of the rail. Always there; Enter adds it and
// puts the cursor in its description
function MilestoneDraft({ value, adding, onChange, onAdd, onIndent, onUp }: {
    value: string; adding: boolean; onChange: (t: string) => void; onAdd: (t: string) => void;
    onIndent?: (t: string) => void; onUp: () => void;
}) {
    const nav = useNav();
    const indent: [string, string][] = onIndent ? [["⇥", value.trim() ? "Make it a deliverable" : "Deliverable instead"]] : [];
    return (
        <div className={cn(ROW, "px-5 pt-3 pb-4")}>
            <div className="flex min-w-0 gap-3">
                <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground/70">
                    <PlusIcon className="size-3" />
                </span>
                <textarea
                    id="field-draft-milestone"
                    ref={nav.register("draft-milestone")}
                    rows={1}
                    value={value}
                    readOnly={adding}
                    aria-label="New milestone title"
                    placeholder="Add milestone"
                    data-hints={value.trim()
                        ? hints(["↵", "Add milestone"], ...indent, ["Esc", "Done"])
                        : hints(["↵", "Add"], ...indent, ["↑", "Back up"])}
                    onChange={(e) => onChange(oneLine(e.target.value))}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            if (value.trim() && !adding) onAdd(value.trim());
                            return;
                        }
                        if (e.key === "Tab" && !e.shiftKey && onIndent) {
                            e.preventDefault();
                            return onIndent(value);
                        }
                        if (e.key === "ArrowUp" && isPlainArrow(e)) {
                            e.preventDefault();
                            onUp();
                        }
                    }}
                    className={cn(GHOST_FIELD, "text-[15px] leading-6 font-semibold tracking-[-0.01em] placeholder:font-medium")}
                />
            </div>
            <AddingHint value={value} adding={adding} />
        </div>
    );
}

function GripHandle({ handle, label, row, className }: { handle: ReturnType<typeof useSortableItem>["handle"]; label: string; row: "mr" | "d"; className?: string }) {
    return (
        <button
            type="button"
            {...handle}
            // ⌥↑ / ⌥↓ reorder from the keyboard, so the handle stays out of the Tab order
            tabIndex={-1}
            aria-label={label}
            className={cn(
                "absolute left-0.5 z-[3] cursor-grab touch-none rounded p-0.5 text-muted-foreground/50 opacity-0 transition-opacity hover:text-foreground pointer-coarse:opacity-100",
                row === "mr" ? "group-hover/mr:opacity-100" : "group-hover/d:opacity-100",
                className,
            )}
        >
            <GripVerticalIcon className="size-3.5" />
        </button>
    );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            tabIndex={-1}
            aria-label={label}
            title={label}
            onClick={onClick}
            className="rounded-md p-1 text-muted-foreground/60 transition hover:bg-black/[0.05] hover:text-foreground [&_svg]:size-3.5"
        >
            {children}
        </button>
    );
}

// the timeline cell's top-right summary
export function TimelineMeta() {
    const { milestones, deliverables } = useSow();
    if (deliverables.length === 0) return null;
    const start = deliverables.map((d) => dayOf(d.startDate)).sort()[0];
    const end = deliverables.map((d) => dayOf(d.endDate)).sort().at(-1)!;
    return (
        <span className="tabular-nums">
            {milestones.length} milestones · {deliverables.length} deliverables · {span(start, end)}
        </span>
    );
}
