"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeftIcon, CheckIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtShort } from "@/app/hub/projects/[projectId]/_sow/dates";
import { TODAY, type Deliverable, type Milestone } from "./data";
import { CARD_GAP, CARD_WIDTH, type DockCard, isLate, useMock } from "./store";
import { AddTaskLine, SheetLabel, ShowDone, TaskRow, sortTasks, useSwipeDown } from "./bits";
import { DeliverableBody } from "./deliverable-sheet";
import { TaskBody } from "./task-sheet";

// The dock: a card per opened milestone, standing on the bottom edge of the
// screen over the page, side by side and centered as a group. Every card is
// the same size. A card goes milestone → deliverable → task; the button at
// its top goes back one level and says where to (Tab does the same, and
// closes the card from its milestone; Esc closes it, ongoing.tsx). Nothing jumps: cards rise in and
// drop out at the screen's edge, the others slide over, and moving between
// levels slides the content
//
//      ┌ Milestone 4 ─────── × ┐ ┌ ← 5 Final  Tab ───────── × ┐
//      │ Build                 │ │ Final report                │
//      │ ▢ Playbook          › │ │ ○ Outline the final report  │
//      │ ▢ Sign-up flow      › │ │                             │
//   ═══════════════════════ bottom of the screen ═══════════════════════

const SLIDE = { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
const DROP = { duration: 150, easing: "cubic-bezier(0.4, 0, 1, 1)" };
const LEVEL = { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

// a card as it was just before a change
type Was = { left: number; depth: number; rect: DOMRect; clone: HTMLElement };

export function Dock() {
    const { cards, view, beforeDockChangeRef } = useMock();
    const els = useRef(new Map<string, HTMLElement>());
    const before = useRef(new Map<string, Was>());

    // the store calls this just before the cards change: where each card is,
    // how deep, and a copy of it to drop out if it's closing
    useEffect(() => {
        beforeDockChangeRef.current = () => {
            before.current = new Map(
                [...els.current].map(([id, el]) => [id, {
                    left: el.offsetLeft,
                    depth: Number(el.dataset.depth),
                    rect: el.getBoundingClientRect(),
                    clone: el.cloneNode(true) as HTMLElement,
                }]),
            );
        };
        return () => {
            beforeDockChangeRef.current = null;
        };
    }, [beforeDockChangeRef]);

    // after the change, before the screen paints
    useLayoutEffect(() => {
        for (const [id, el] of els.current) {
            const was = before.current.get(id);
            // a new card rises from the screen's edge
            if (!was) {
                el.animate([{ transform: "translateY(100%)" }, { transform: "none" }], SLIDE);
                continue;
            }
            // one that moved over slides from where it was
            if (was.left !== el.offsetLeft) el.animate([{ transform: `translateX(${was.left - el.offsetLeft}px)` }, { transform: "none" }], SLIDE);
            // one that went in or back: the new content slides in from that side
            const depth = Number(el.dataset.depth);
            if (was.depth !== depth) {
                const dir = depth > was.depth ? 1 : -1;
                el.querySelector("[data-card-body]")?.animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: "none" }], LEVEL);
            }
        }
        // a closed card is gone from the page; its copy drops out where it stood
        for (const [id, was] of before.current) {
            if (els.current.has(id)) continue;
            const ghost = was.clone;
            ghost.setAttribute("aria-hidden", "true");
            Object.assign(ghost.style, {
                position: "fixed", left: `${was.rect.left}px`, top: `${was.rect.top}px`,
                width: `${was.rect.width}px`, height: `${was.rect.height}px`, margin: "0", zIndex: "30", pointerEvents: "none", transform: "none",
            });
            document.body.append(ghost);
            ghost.animate([{ transform: "none" }, { transform: "translateY(100%)" }], DROP).onfinish = () => ghost.remove();
        }
        before.current = new Map();
    }, [cards]);

    // on phones and tablets an open card holds the screen: the page behind
    // it doesn't scroll, only the card's own content does. Phones and tablets:
    // a touch screen, or a window narrower than lg (where the sidebar folds away)
    const showing = cards.length > 0 && view === "plan";
    useEffect(() => {
        if (!showing) return;
        const small = window.matchMedia("(pointer: coarse), (max-width: 63.98rem)");
        const root = document.documentElement;
        const apply = () => {
            root.style.overflow = small.matches ? "hidden" : "";
        };
        apply();
        small.addEventListener("change", apply);
        return () => {
            small.removeEventListener("change", apply);
            root.style.overflow = "";
        };
    }, [showing]);

    // the cards belong to the plan; other tabs don't show them
    if (cards.length === 0 || view !== "plan") return null;
    return (
        // lg:left-60 keeps clear of the hub's sidebar (components/hub/shell.tsx), so
        // the group centers on the page. Clicks between cards reach the page.
        // pt-8: room for the cards' shadow, which the scroll box would cut
        // px-4 and left-60 are the store's DOCK_PADDING and SIDEBAR, which say how many cards fit
        <section aria-label="Open milestones" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 overflow-x-auto px-4 pt-8 max-sm:px-0 lg:left-60">
            {/* relative: the cards' offsetLeft is measured from here */}
            <div className="relative flex items-end justify-center-safe" style={{ gap: CARD_GAP }}>
                {cards.map((c) => (
                    <Card
                        key={c.milestoneId}
                        card={c}
                        cardRef={(el) => {
                            els.current.set(c.milestoneId, el);
                            return () => {
                                els.current.delete(c.milestoneId);
                            };
                        }}
                    />
                ))}
            </div>
        </section>
    );
}

function Card({ card, cardRef }: { card: DockCard; cardRef: (el: HTMLElement) => () => void }) {
    const { milestones, deliverables, tasks, cards, activeCard, setTouched, openInCard, upCard, closeCard } = useMock();
    const index = milestones.findIndex((x) => x.id === card.milestoneId);
    const m = milestones[index];
    const d = deliverables.find((x) => x.id === card.deliverableId) ?? null;
    // a task deleted from the card is gone: the card falls back to its deliverable
    const t = tasks.find((x) => x.id === card.taskId) ?? null;
    // closing drops it from where the finger left it, via the dock's ghost
    const swipe = useSwipeDown("article", () => closeCard(card.milestoneId));
    if (!m) return null;

    const go = (deliverableId: string | null, taskId: string | null) => openInCard(m.id, deliverableId, taskId);
    // how deep it is, for the dock's level slide: milestone 0, deliverable 1, task 2
    const depth = t ? 2 : d ? 1 : 0;
    const active = activeCard === m.id;
    // where the back button goes: a task's deliverable, else the milestone
    const back = t && d ? { kind: "deliverable", name: d.title } : { kind: "milestone", name: `${index + 1} ${m.title}` };

    return (
        <article
            ref={cardRef}
            data-depth={depth}
            aria-label={m.title}
            style={{ "--card-w": `${CARD_WIDTH}px` } as React.CSSProperties}
            onPointerDown={() => setTouched(m.id)}
            className={cn(
                // a phone gets one card, the screen's full width: a sheet from the bottom
                "pointer-events-auto flex h-[min(36rem,70dvh)] w-(--card-w) shrink-0 max-sm:w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-[0_-10px_40px_-12px_rgba(0,0,0,0.25)] ring-1 transition-shadow",
                // with more than one, the one Tab and Esc act on is marked
                active && cards.length > 1 ? "ring-primary/30" : "ring-black/[0.07]",
            )}
        >
            {/* on a touch screen the top of the card is a handle: drag it down to close */}
            <div {...swipe} className="shrink-0 touch-none">
                <span aria-hidden className="mx-auto mt-2 -mb-1 hidden h-1 w-9 rounded-full bg-black/15 pointer-coarse:block" />
                <header className="flex h-12 shrink-0 items-center gap-2 pr-2.5 pl-3">
                    {depth > 0 ? (
                        <button
                            type="button"
                            onClick={() => upCard(m.id)}
                            aria-label={`Back to the ${back.kind}, ${back.name}`}
                            title={`Back to the ${back.kind}`}
                            className={cn("group/back inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-secondary px-2.5 text-[13px] font-medium transition hover:bg-black/[0.08]", active && "any-pointer-fine:pr-1.5")}
                        >
                            <ArrowLeftIcon className="size-4 shrink-0 transition group-hover/back:-translate-x-0.5" />
                            <span className="truncate">{back.name}</span>
                            {active && <Kbd className="ml-0.5">Tab</Kbd>}
                        </button>
                    ) : (
                        <span className="px-1.5 text-[12px] text-muted-foreground">Milestone {index + 1}</span>
                    )}
                    <span className="flex-1" />
                    <button
                        type="button"
                        onClick={() => closeCard(m.id)}
                        aria-label={`Close ${m.title}`}
                        title={active ? (depth > 0 ? "Close (Esc)" : "Close (Esc or Tab)") : "Close"}
                        className={cn(
                            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground",
                            "px-2",
                            active && "any-pointer-fine:pl-1.5",
                        )}
                    >
                        {/* at the milestone Tab has no level left to go up, so it closes too */}
                        {active && (depth > 0 ? <Kbd>Esc</Kbd> : <Kbd>Esc <span className="text-muted-foreground/50">|</span> Tab</Kbd>)}
                        <XIcon className="size-4" />
                    </button>
                </header>
            </div>
            {/* keyed by what it shows, so moving levels mounts fresh content for the dock to slide in */}
            <div data-card-body key={t ? `t:${t.id}` : d ? `d:${d.id}` : "m"} className="flex min-h-0 flex-1 flex-col">
                {t ? (
                    <TaskBody task={t} inCard />
                ) : d ? (
                    <DeliverableBody d={d} onOpenTask={(id) => go(d.id, id)} />
                ) : (
                    <MilestoneBody m={m} onOpen={go} />
                )}
            </div>
        </article>
    );
}

// the key that does what the button does; shown on the active card only, and
// only where there's a mouse or trackpad (so a keyboard is likely). A touch-only
// phone or iPad never shows it; an iPad with a trackpad does
function Kbd({ className, children }: { className?: string; children: React.ReactNode }) {
    return (
        <kbd className={cn("hidden rounded-md bg-card px-1.5 py-px font-sans text-[10px] font-medium text-muted-foreground ring-1 ring-black/10 any-pointer-fine:inline", className)}>
            {children}
        </kbd>
    );
}

// a milestone: its deliverables to go into, and its own tasks
function MilestoneBody({ m, onOpen }: { m: Milestone; onOpen: (deliverableId: string | null, taskId: string | null) => void }) {
    const { deliverables, tasks, addTask } = useMock();
    const own = deliverables.filter((d) => d.milestoneId === m.id).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
    const delivered = own.filter((d) => d.completedAt).length;
    const ownTasks = sortTasks(tasks.filter((t) => t.milestoneId === m.id && !t.deliverableId));
    const open = ownTasks.filter((t) => t.status === "ongoing");
    const finished = ownTasks.filter((t) => t.status !== "ongoing");
    const [showDone, setShowDone] = useState(false);

    return (
        <div className="flex-1 overflow-y-auto px-6 pt-1 pb-6">
            <h2 className="text-[22px] leading-tight font-semibold tracking-tight">{m.title}</h2>
            {m.description && <p className="mt-1 text-[13px] text-muted-foreground">{m.description}</p>}

            <SheetLabel className="mt-5">
                Deliverables <span className="normal-case">· {delivered} of {own.length} delivered</span>
            </SheetLabel>
            <ul className="-mx-2">
                {own.map((d) => (
                    <li key={d.id}>
                        <DeliverableLine d={d} onOpen={() => onOpen(d.id, null)} />
                    </li>
                ))}
            </ul>

            <SheetLabel className="mt-6">Milestone tasks</SheetLabel>
            <ul className="-mx-2">
                {open.map((t) => <TaskRow key={t.id} task={t} onOpen={(id) => onOpen(null, id)} />)}
                {showDone && finished.map((t) => <TaskRow key={t.id} task={t} onOpen={(id) => onOpen(null, id)} />)}
            </ul>
            <div className="-mx-2">
                <ShowDone count={finished.length} open={showDone} onToggle={() => setShowDone((v) => !v)} />
                {/* a task added here opens right away, to fill in */}
                <AddTaskLine onAdd={(title) => onOpen(null, addTask({ title, milestoneId: m.id, deliverableId: null }))} />
            </div>
        </div>
    );
}

// one deliverable in a milestone card: delivered or not, and its tasks done
// by the arrow; the count goes red while one is late
function DeliverableLine({ d, onOpen }: { d: Deliverable; onOpen: () => void }) {
    const { tasks } = useMock();
    const mine = tasks.filter((t) => t.deliverableId === d.id && t.status !== "cancelled");
    const finished = mine.filter((t) => t.status === "completed").length;
    const late = mine.some(isLate);

    return (
        <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-black/[0.03]">
            {/* square like the deliverable's own check, but only shows it here */}
            <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-[5px] ring-1", d.completedAt ? "bg-success ring-success" : "ring-black/20")}>
                {d.completedAt && <CheckIcon className="size-3 text-white" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[14px] font-medium", d.completedAt && "text-muted-foreground")}>{d.title}</span>
                <Standing d={d} />
            </span>
            {mine.length > 0 && (
                <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
                    <span className={cn(late && "font-medium text-destructive")}>{finished}</span> of {mine.length} task{mine.length === 1 ? "" : "s"}
                </span>
            )}
            <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
    );
}

// a line under the title only when there's something to say: delivered, or not started
function Standing({ d }: { d: Deliverable }) {
    const text =
        d.completedAt ? <span className="text-success">Delivered {fmtShort(d.completedAt)}</span>
        : d.start > TODAY ? <>Starts {fmtShort(d.start)}</>
        : null;
    return text && <span className="block truncate text-[12px] text-muted-foreground">{text}</span>;
}
