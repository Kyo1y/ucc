"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, CheckIcon, LockIcon, TriangleAlertIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn, pageZoom } from "@/lib/utils";
import { useSow } from "./context";
import type { Check } from "./checks";
import { jumpTo } from "./jump";
import { ReadyConfirm, useMarkReady } from "./next-steps";
import { Kbd } from "./ui";

// Just a progress ring, floating over the page. It opens the checklist
// (Mark ready is there too). While you're in a field, a pill grows out of the
// ring and shows the keys that work there.
// Drag it anywhere over the page (not over the sidebar); ⌘\ hides it, and
// brings it back with the checklist open. ⌘H does the same where the browser
// lets the page have it (on a Mac the system takes it to hide the browser)

type Spot = { x: number; y: number; flip: boolean };
const RADIUS = 22; // the ring's button plus the pill's padding
const MARGIN = 12; // closest it gets to an edge

// the area it may sit in: the page, right of the sidebar
function area() {
    const zoom = pageZoom();
    const left = (document.querySelector("main")?.getBoundingClientRect().left ?? 0) / zoom;
    return { left, right: window.innerWidth / zoom, bottom: window.innerHeight / zoom };
}
function place(x: number, y: number): Spot {
    const a = area();
    const min = RADIUS + MARGIN;
    const cx = Math.min(Math.max(x, a.left + min), a.right - min);
    const cy = Math.min(Math.max(y, min), a.bottom - min);
    // on the right half the pill grows leftwards, so hints never run off screen
    return { x: cx, y: cy, flip: cx > (a.left + a.right) / 2 };
}

type DockProps = {
    // the checklist and whether the dock is hidden live in the editor, so
    // "What happens next" can open the checklist too
    open: boolean;
    onOpenChange: (open: boolean) => void;
    hidden: boolean;
    onHiddenChange: (hidden: boolean) => void;
};

export function Dock({ open, onOpenChange, hidden, onHiddenChange }: DockProps) {
    const { checks, ready } = useSow();
    const left = checks.filter((c) => !c.done);
    const [pending, markReady] = useMarkReady();
    // the popover shows the list first; Mark ready swaps it for the confirm
    const [confirming, setConfirming] = useState(false);
    // null: the default spot, bottom centre of the page (set in CSS, so the
    // server render needs no window size)
    const [spot, setSpot] = useState<Spot | null>(null);
    const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
    // the next "open" is swallowed: after a drag, or when the click only
    // took the cursor out of a field
    const swallow = useRef(false);

    const setOpen = (o: boolean) => {
        onOpenChange(o);
        if (!o) setConfirming(false);
    };

    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
            if (e.key !== "\\" && e.key.toLowerCase() !== "h") return;
            e.preventDefault();
            if (hidden) {
                onHiddenChange(false);
                onOpenChange(true);
            } else {
                onOpenChange(false);
                setConfirming(false);
                onHiddenChange(true);
            }
        }
        // keep it on screen when the window shrinks
        function onResize() {
            setSpot((p) => (p ? place(p.x, p.y) : p));
        }
        document.addEventListener("keydown", onKey);
        window.addEventListener("resize", onResize);
        return () => {
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("resize", onResize);
        };
    }, [hidden, onHiddenChange, onOpenChange]);

    if (hidden) return null;

    const label = ready
        ? "Locked for signing"
        : left.length
            ? `${left.length} ${left.length === 1 ? "thing" : "things"} left before the SOW is ready`
            : "Everything's in. Ready to mark ready";
    const flip = spot?.flip ?? false;

    return (
        // a zero-size point at the ring's centre; the pill hangs off it
        <div
            className={cn("fixed z-30 size-0 animate-in fade-in zoom-in-90 duration-200", !spot && "bottom-[42px] left-1/2 md:left-[calc(50%+7.5rem)]")}
            style={spot ? { left: spot.x, top: spot.y } : undefined}
        >
            <div
                className={cn(
                    "absolute -top-[22px] flex w-max items-center rounded-full bg-white/85 p-1 shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.08] backdrop-blur-xl backdrop-saturate-150",
                    flip ? "-right-[22px] flex-row-reverse" : "-left-[22px]",
                )}
            >
                <Popover
                    open={open}
                    onOpenChange={(o) => {
                        if (o && swallow.current) {
                            swallow.current = false;
                            return;
                        }
                        setOpen(o);
                    }}
                >
                    <PopoverTrigger
                        aria-label={label}
                        title={`${label}\nDrag to move · ⌘\\ to hide`}
                        onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            // a field had the cursor: this click only takes it out
                            swallow.current = !!document.activeElement?.closest("[data-hints]");
                            const r = e.currentTarget.getBoundingClientRect();
                            const zoom = pageZoom();
                            drag.current = { dx: (e.clientX - (r.left + r.width / 2)) / zoom, dy: (e.clientY - (r.top + r.height / 2)) / zoom, sx: e.clientX / zoom, sy: e.clientY / zoom, moved: false };
                            e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                            const d = drag.current;
                            if (!d) return;
                            const zoom = pageZoom();
                            const x = e.clientX / zoom;
                            const y = e.clientY / zoom;
                            // a few pixels of wobble is still a click
                            if (!d.moved && Math.hypot(x - d.sx, y - d.sy) < 4) return;
                            if (!d.moved) {
                                d.moved = true;
                                setOpen(false);
                            }
                            setSpot(place(x - d.dx, y - d.dy));
                        }}
                        onPointerUp={() => {
                            if (drag.current?.moved) swallow.current = true;
                            drag.current = null;
                        }}
                        onClick={() => {
                            // leave the field for real (Safari doesn't move focus to buttons)
                            if (swallow.current) (document.activeElement as HTMLElement | null)?.blur();
                        }}
                        className="flex size-9 shrink-0 cursor-pointer touch-none items-center justify-center rounded-full transition outline-none select-none hover:bg-black/[0.05] focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
                    >
                        <ProgressRing done={checks.length - left.length} total={checks.length} ready={ready} />
                    </PopoverTrigger>
                    <PopoverContent side="top" align="center" sideOffset={10} className="w-80 p-0">
                        {ready ? (
                            <div className="p-4">
                                <p className="flex items-center gap-2 text-[14px] font-semibold"><LockIcon className="size-3.5 text-primary" /> Locked for signing</p>
                                <p className="mt-1 text-[13px] leading-snug text-muted-foreground">Next, upload the copy signed by the PM and the client.</p>
                                <div className="mt-3.5 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpen(false);
                                            jumpTo("next-steps");
                                        }}
                                        className="h-8 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:bg-primary/90"
                                    >
                                        Next steps
                                    </button>
                                </div>
                            </div>
                        ) : confirming ? (
                            <div className="p-4">
                                <ReadyConfirm
                                    cancel="Back"
                                    onCancel={() => setConfirming(false)}
                                    onConfirm={() => {
                                        setOpen(false);
                                        markReady();
                                    }}
                                />
                            </div>
                        ) : (
                            <Checklist
                                checks={checks}
                                pending={pending}
                                onJump={(c) => {
                                    setOpen(false);
                                    jumpTo(c.target);
                                }}
                                onMarkReady={() => setConfirming(true)}
                            />
                        )}
                    </PopoverContent>
                </Popover>
                <KeyHints flip={flip} />
            </div>
        </div>
    );
}

function ProgressRing({ done, total, ready }: { done: number; total: number; ready: boolean }) {
    const r = 9;
    const c = 2 * Math.PI * r;
    const complete = ready || done === total;
    return (
        <span className="relative flex size-6 items-center justify-center">
            <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90">
                <circle cx="12" cy="12" r={r} fill="none" strokeWidth="2.5" className="stroke-black/[0.08]" />
                <circle
                    cx="12" cy="12" r={r} fill="none" strokeWidth="2.5" strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={complete ? 0 : c * (1 - done / total)}
                    className={cn("transition-[stroke-dashoffset,stroke] duration-500", complete && !ready ? "stroke-success" : "stroke-primary")}
                />
            </svg>
            {ready ? <LockIcon className="size-2.5 text-primary" strokeWidth={2.75} /> : complete && <CheckIcon className="size-3 text-success" strokeWidth={3} />}
        </span>
    );
}

const GROUPS = ["People", "Scope", "Meetings", "Timeline"] as const;

function Checklist({ checks, pending, onJump, onMarkReady }: { checks: Check[]; pending: boolean; onJump: (c: Check) => void; onMarkReady: () => void }) {
    const left = checks.filter((c) => !c.done);
    return (
        <div>
            <div className="border-b border-black/[0.06] px-4 pt-3.5 pb-3">
                <p className="text-[14px] font-semibold">
                    {left.length ? `${left.length} ${left.length === 1 ? "thing" : "things"} left` : "Ready to mark ready"}
                </p>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                    {left.length ? "Click one to go straight to it." : "Everything the paper SOW asks for is filled in."}
                </p>
            </div>
            <div className="max-h-[calc(50vh/var(--hub-scale))] overflow-y-auto p-1.5">
                {GROUPS.map((g) => {
                    const missing = left.filter((c) => c.group === g);
                    return (
                        <div key={g} className="py-1">
                            <p className="flex items-center px-2.5 py-1 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                                {g}
                                {missing.length === 0 && <CheckIcon className="ml-auto size-3.5 text-success" />}
                            </p>
                            {missing.map((c) => (
                                <button
                                    key={c.key}
                                    type="button"
                                    onClick={() => onJump(c)}
                                    className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
                                >
                                    <TriangleAlertIcon className="size-3.5 shrink-0 text-warning" />
                                    <span className="min-w-0 flex-1 truncate">{c.label}</span>
                                    <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" />
                                </button>
                            ))}
                        </div>
                    );
                })}
            </div>
            {/* while things are missing, the list above already says why it can't be pressed */}
            <div className="flex items-center justify-end border-t border-black/[0.06] p-2.5">
                <button
                    type="button"
                    disabled={left.length > 0 || pending}
                    onClick={onMarkReady}
                    className="h-8 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground shadow-sm transition outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:bg-black/[0.06] disabled:text-muted-foreground disabled:shadow-none"
                >
                    {pending ? "Checking…" : "Mark ready"}
                </button>
            </div>
        </div>
    );
}

// the keys that work in the focused field, read from its data-hints. Closed
// (zero width) unless a field with hints has focus; it keeps the last hints
// while it closes so the text doesn't vanish before the pill shrinks
function KeyHints({ flip }: { flip: boolean }) {
    const [list, setList] = useState<[string, string][]>([]);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        function read() {
            const el = document.activeElement?.closest<HTMLElement>("[data-hints]");
            const raw = el?.dataset.hints ?? "";
            if (raw) setList(raw.split("|").map((p) => p.split(":") as [string, string]));
            setOpen(!!raw);
        }
        // focus moves, and typing can change a field's hints (an "add" line
        // with text says "Add", empty it says "Done")
        const events = ["focusin", "focusout", "keyup", "pointerup"] as const;
        const later = () => requestAnimationFrame(read);
        events.forEach((e) => document.addEventListener(e, later));
        return () => events.forEach((e) => document.removeEventListener(e, later));
    }, []);

    // grid 0fr → 1fr animates to the content's own width
    return (
        <div aria-hidden className={cn("grid transition-[grid-template-columns] duration-300 ease-out max-md:hidden", open ? "grid-cols-[1fr]" : "grid-cols-[0fr]")}>
            <div className="min-w-0 overflow-hidden">
                <div className={cn(flip ? "pr-1.5 pl-3.5" : "pr-3.5 pl-1.5", "flex h-9 items-center gap-3 text-[12px] whitespace-nowrap text-muted-foreground transition-opacity duration-200", open ? "opacity-100" : "opacity-0")}>
                    {list.map(([k, l]) => (
                        <span key={k + l} className="flex items-center gap-1.5">
                            <Kbd>{k}</Kbd>
                            {l}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}
