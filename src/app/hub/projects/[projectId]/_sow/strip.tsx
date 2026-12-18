"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { addDays, compactRange, fmtMonth, fromDays, span, toDays, weekdayIndex } from "./dates";
import { SaveDot, hints, type SaveState } from "./ui";

// The whole schedule in one thin strip under the timeline: every deliverable
// is a block on a shared time scale, numbered by its milestone. Blocks are
// packed into as few lanes as they need (only overlapping ones stack), so the
// strip stays a few lines tall however long the SOW is

export type Range = { start: string; end: string }; // days, both inclusive
export type Domain = { start: number; end: number }; // day numbers; end is exclusive

// the scale: whole weeks, Monday to Monday, with a little air on both ends
export function computeDomain(ranges: Range[]): Domain {
    if (ranges.length === 0) return { start: 0, end: 1 };
    const min = Math.min(...ranges.map((r) => toDays(r.start)));
    const max = Math.max(...ranges.map((r) => toDays(r.end)));
    const start = min - 2 - weekdayIndex(fromDays(min - 2));
    const end = max + 4 - weekdayIndex(fromDays(max + 4)) + 7;
    return { start, end };
}

const pct = (domain: Domain, day: number) => `${((day - domain.start) / (domain.end - domain.start)) * 100}%`;

const LANE = 18; // px: a 14px block and a little air
const MIN_BLOCK = 14; // px: narrowest a block is drawn, so its number fits

export type StripItem = Range & {
    id: string;
    number: number; // its milestone's
    title: string;
    // warning: starts before the previous milestone ends
    tone: "primary" | "gold" | "warning";
    ghost?: boolean; // a deliverable still being typed: where it will land
    // where it's being dragged to; lanes are packed from the saved dates, so
    // a block being dragged doesn't jump lanes under the pointer
    preview?: Range;
};

type StripProps = {
    items: StripItem[];
    domain: Domain;
    today: string | null;
    canEdit: boolean;
    saveState: SaveState;
    // while a block is dragged the scale holds still, or it would run from the pointer
    onFreeze: (domain: Domain | null) => void;
    // the dates a block is being dragged to, so its row's date chip follows along
    onPreview: (id: string, range: Range | null) => void;
    onCommit: (id: string, range: Range) => void;
    // a click on a block: its row's calendar
    onOpen: (id: string) => void;
};

export function Strip({ items, domain, today, canEdit, saveState, onFreeze, onPreview, onCommit, onOpen }: StripProps) {
    const total = domain.end - domain.start;
    // the strip's width, so packing knows how many days a short block really
    // covers on screen (every block is at least MIN_BLOCK px wide)
    const [width, setWidth] = useState(0);
    const lanesRef = useRef<HTMLDivElement>(null);
    const empty = items.length === 0;
    useLayoutEffect(() => {
        const el = lanesRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setWidth(el.clientWidth));
        ro.observe(el);
        return () => ro.disconnect();
        // the strip isn't rendered while there's nothing on it: attach when it appears
    }, [empty]);
    const minDays = width ? Math.ceil((MIN_BLOCK + 2) / (width / total)) : 1;

    // the first lane that's free by the item's start, by where blocks end on
    // screen, not on the calendar
    const laneEnds: number[] = [];
    const laneOf = new Map<string, number>();
    for (const it of [...items].sort((a, b) => a.start.localeCompare(b.start) || a.number - b.number)) {
        const s0 = toDays(it.start);
        let lane = laneEnds.findIndex((end) => end < s0);
        if (lane === -1) lane = laneEnds.push(0) - 1;
        laneEnds[lane] = Math.max(toDays(it.end), s0 + minDays - 1);
        laneOf.set(it.id, lane);
    }
    const lanes = Math.max(1, laneEnds.length);

    const months: number[] = [];
    for (let n = domain.start; n < domain.end; n++) if (fromDays(n).endsWith("-01")) months.push(n);
    const now = today ? toDays(today) : null;
    const showToday = now !== null && now >= domain.start && now < domain.end;

    if (empty) return null;
    return (
        <div aria-label="Schedule" className="border-t border-black/[0.05] px-5 pt-2 pb-4">
            {/* month names and today, on the same scale as the blocks */}
            <div className="relative mb-1 flex h-5 items-center text-[10.5px] font-medium text-muted-foreground">
                {months.map((n) => (
                    <span key={n} className="absolute pl-1" style={{ left: pct(domain, n) }}>
                        {fmtMonth(fromDays(n))}
                        {fromDays(n).endsWith("01-01") && <span className="ml-1 text-muted-foreground/60">{fromDays(n).slice(0, 4)}</span>}
                    </span>
                ))}
                {showToday && (
                    <span className="absolute z-[4] -translate-x-1/2 rounded-full bg-primary px-1.5 py-px text-[9.5px] font-semibold text-primary-foreground" style={{ left: pct(domain, now + 0.5) }}>
                        Today
                    </span>
                )}
                <SaveDot state={saveState} className="absolute right-0" />
            </div>
            <div ref={lanesRef} className="relative" style={{ height: lanes * LANE }}>
                {months.map((n) => (
                    <span key={n} aria-hidden className="absolute -top-6 bottom-0 w-px bg-black/[0.06]" style={{ left: pct(domain, n) }} />
                ))}
                {showToday && <span aria-hidden className="absolute -top-1 bottom-0 z-[1] w-px bg-primary/40" style={{ left: pct(domain, now + 0.5) }} />}
                {Array.from({ length: lanes }, (_, lane) => (
                    <div key={lane} className="absolute inset-x-0" style={{ top: lane * LANE, height: LANE }}>
                        {items.filter((it) => laneOf.get(it.id) === lane).map((it) =>
                            it.ghost ? (
                                <span
                                    key={it.id}
                                    aria-hidden
                                    className="absolute inset-y-[2px] flex items-center justify-center rounded-[4px] border border-dashed border-primary/50 bg-primary/[0.06] text-[9.5px] font-semibold text-primary/60 animate-in fade-in"
                                    style={{ left: pct(domain, toDays(it.start)), width: `${((toDays(it.end) - toDays(it.start) + 1) / total) * 100}%`, minWidth: MIN_BLOCK }}
                                >
                                    {it.number}
                                </span>
                            ) : (
                                <Bar
                                    key={it.id}
                                    item={it}
                                    domain={domain}
                                    canEdit={canEdit}
                                    onFreeze={onFreeze}
                                    onPreview={(r) => onPreview(it.id, r)}
                                    onCommit={(r) => onCommit(it.id, r)}
                                    onClick={() => onOpen(it.id)}
                                />
                            ),
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

type BarProps = {
    item: StripItem;
    domain: Domain;
    canEdit: boolean;
    onFreeze: (domain: Domain | null) => void;
    onPreview: (range: Range | null) => void;
    onCommit: (range: Range) => void;
    onClick: () => void;
};

// a deliverable's block. Hover for its name and dates. Drag the middle to
// move it, an end to stretch it (blocks of 3+ days); a click (no drag) opens
// its row's calendar. Focused, ← → move it a day (⇧ a week) and ⌥← ⌥→
// change its length. Read-only, a click only scrolls to its row
function Bar({ item, domain, canEdit, onFreeze, onPreview, onCommit, onClick }: BarProps) {
    const { number, title, tone } = item;
    const { start, end } = item.preview ?? item;
    const ref = useRef<HTMLDivElement>(null);
    const drag = useRef<{ x0: number; s0: number; e0: number; mode: "move" | "start" | "end"; pxPerDay: number; last: Range | null } | null>(null);
    const [dragging, setDragging] = useState(false);
    const s = toDays(start);
    const e = toDays(end);
    const total = domain.end - domain.start;
    const stretchy = canEdit && e - s >= 2;

    function onPointerDown(ev: React.PointerEvent<HTMLDivElement>) {
        if (ev.button !== 0) return;
        ev.preventDefault();
        const track = ref.current!.parentElement!.getBoundingClientRect();
        const edge = (ev.target as HTMLElement).dataset.edge as "start" | "end" | undefined;
        drag.current = { x0: ev.clientX, s0: s, e0: e, mode: edge ?? "move", pxPerDay: track.width / total, last: null };
        ref.current!.setPointerCapture(ev.pointerId);
        ref.current!.focus({ preventScroll: true });
        onFreeze(domain);
        setDragging(true);
    }
    function onPointerMove(ev: React.PointerEvent<HTMLDivElement>) {
        const g = drag.current;
        if (!g) return;
        const dd = Math.round((ev.clientX - g.x0) / g.pxPerDay);
        let ns = g.s0;
        let ne = g.e0;
        if (g.mode === "move") {
            ns += dd;
            ne += dd;
        } else if (g.mode === "start") ns = Math.min(g.s0 + dd, g.e0);
        else ne = Math.max(g.e0 + dd, g.s0);
        const r = { start: fromDays(ns), end: fromDays(ne) };
        if (r.start === g.last?.start && r.end === g.last?.end) return;
        if (dd !== 0 || g.last) {
            g.last = r;
            onPreview(r);
        }
    }
    function onPointerUp() {
        const g = drag.current;
        drag.current = null;
        onFreeze(null);
        setDragging(false);
        onPreview(null);
        if (!g) return;
        if (!g.last) return onClick();
        onCommit(g.last);
    }
    function onKeyDown(ev: React.KeyboardEvent<HTMLDivElement>) {
        if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            return onClick();
        }
        if (!canEdit || (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight")) return;
        ev.preventDefault();
        const step = (ev.key === "ArrowLeft" ? -1 : 1) * (ev.shiftKey ? 7 : 1);
        if (ev.altKey) onCommit({ start, end: fromDays(Math.max(s, e + step)) });
        else onCommit({ start: addDays(start, step), end: addDays(end, step) });
    }

    const fill = { primary: "bg-primary/85 hover:bg-primary", gold: "bg-gold/85 hover:bg-gold", warning: "bg-warning/80 hover:bg-warning" }[tone];

    return (
        <div
            ref={ref}
            role={canEdit ? "slider" : "button"}
            tabIndex={0}
            aria-label={canEdit ? `${title} dates` : `${title}, ${compactRange(start, end)}`}
            {...(canEdit && {
                "aria-valuetext": compactRange(start, end),
                "aria-valuemin": domain.start,
                "aria-valuemax": domain.end,
                "aria-valuenow": s,
                "data-hints": hints(["←→", "Move a day"], ["⇧←→", "A week"], ["⌥←→", "Length"], ["↵", "Calendar"]),
                onPointerDown,
                onPointerMove,
                onPointerUp,
                onPointerCancel: onPointerUp,
            })}
            onClick={canEdit ? undefined : onClick}
            onKeyDown={onKeyDown}
            className={cn(
                "group/bar absolute inset-y-[2px] z-[2] touch-none outline-none select-none hover:z-[3] focus-visible:z-[3]",
                !canEdit ? "cursor-pointer" : dragging ? "z-[3] cursor-grabbing" : "cursor-grab transition-[left,width] duration-200",
            )}
            style={{ left: pct(domain, s), width: `${((e - s + 1) / total) * 100}%`, minWidth: MIN_BLOCK }}
        >
            <span
                className={cn(
                    "absolute inset-0 flex items-center justify-center overflow-hidden rounded-[4px] text-[9.5px] leading-none font-semibold text-white/95 tabular-nums shadow-[inset_0_-1px_0_rgba(0,0,0,0.12)] ring-1 ring-card transition-colors group-focus-visible/bar:ring-3 group-focus-visible/bar:ring-ring/60",
                    fill,
                    dragging && "ring-3 ring-ring/40",
                )}
            >
                {number}
                {stretchy && (
                    <>
                        {/* grab the ends to stretch; they show as small notches on hover */}
                        <span data-edge="start" className="absolute inset-y-0 left-0 w-2 cursor-ew-resize">
                            <span className="pointer-events-none absolute top-1/2 left-[3px] h-1.5 w-px -translate-y-1/2 bg-white/0 transition-colors group-hover/bar:bg-white/70" />
                        </span>
                        <span data-edge="end" className="absolute inset-y-0 right-0 w-2 cursor-ew-resize">
                            <span className="pointer-events-none absolute top-1/2 right-[3px] h-1.5 w-px -translate-y-1/2 bg-white/0 transition-colors group-hover/bar:bg-white/70" />
                        </span>
                    </>
                )}
            </span>
            {/* the name on hover; the dates follow along while dragging */}
            <span
                className={cn(
                    "pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-[11.5px] whitespace-nowrap text-background shadow-lg transition-opacity duration-150",
                    dragging ? "opacity-100" : "opacity-0 group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100",
                )}
            >
                <span className="font-medium">{title}</span>
                <span className="text-background/65 tabular-nums"> · {compactRange(start, end)}{dragging && ` · ${span(start, end)}`}</span>
            </span>
        </div>
    );
}
