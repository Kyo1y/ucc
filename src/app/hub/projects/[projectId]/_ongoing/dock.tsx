"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeftIcon, CheckIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { Pill } from "@/components/brand";
import { cn, pageZoom } from "@/lib/utils";
import { fmtShort } from "../_sow/dates";
import { nyDay } from "@/domain/checkIns";
import type { Deliverable, Milestone } from "./data";
import { CARD_GAP, CARD_WIDTH, type DockCard, type MilestoneCard, type TaskCard, useOngoing } from "./store";
import { AddTaskLine, FileChip, Kbd, SheetLabel, ShowDone, TaskRow, sortTasks, useSwipeDown } from "./bits";
import { DeliverableBody } from "./deliverable-sheet";
import { NewTask, TaskBody } from "./task-body";
import { AddFile } from "./file-add";

// Milestone and standalone task cards share the same dock, animations and
// screen space. Milestone cards retain their back navigation.
const SLIDE = { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
const DROP = { duration: 150, easing: "cubic-bezier(0.4, 0, 1, 1)" };
const LEVEL = { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

// a card as it was just before a change
type Was = { left: number; depth: number; rect: DOMRect; clone: HTMLElement };

export function Dock() {
    const { cards, beforeDockChangeRef } = useOngoing();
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
            const zoom = pageZoom();
            ghost.setAttribute("aria-hidden", "true");
            ghost.setAttribute("inert", "");
            Object.assign(ghost.style, {
                position: "fixed", left: `${was.rect.left / zoom}px`, top: `${was.rect.top / zoom}px`,
                width: `${was.rect.width / zoom}px`, height: `${was.rect.height / zoom}px`, margin: "0", zIndex: "30", pointerEvents: "none", transform: "none",
            });
            document.body.append(ghost);
            ghost.animate([{ transform: "none" }, { transform: "translateY(100%)" }], DROP).onfinish = () => ghost.remove();
        }
        before.current = new Map();
    }, [cards]);

    // on phones and tablets an open card holds the screen: the page behind
    // it doesn't scroll, only the card's own content does. Phones and tablets:
    // a touch screen, or a window narrower than lg (where the sidebar folds away)
    const showing = cards.length > 0;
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

    if (!showing) return null;
    return (
        // lg:left-60 keeps clear of the hub's sidebar (components/hub/shell.tsx), so
        // the group centers on the page. Clicks between cards reach the page.
        // pt-8: room for the cards' shadow, which the scroll box would cut
        // px-4 and left-60 are the store's DOCK_PADDING and SIDEBAR, which say how many cards fit
        <section aria-label="Open project dock" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 overflow-x-auto px-4 pt-8 max-sm:px-0 lg:left-60">
            {/* relative: the cards' offsetLeft is measured from here */}
            <div className="relative flex items-end justify-center-safe" style={{ gap: CARD_GAP }}>
                {cards.map((c) => (
                    <Card
                        key={c.id}
                        card={c}
                        cardRef={(el) => {
                            els.current.set(c.id, el);
                            return () => {
                                els.current.delete(c.id);
                            };
                        }}
                    />
                ))}
            </div>
        </section>
    );
}

type CardRef = (el: HTMLElement) => () => void;

function Card({ card, cardRef }: { card: DockCard; cardRef: CardRef }) {
    return card.kind === "milestone"
        ? <MilestoneDockCard card={card} cardRef={cardRef} />
        : <TaskDockCard card={card} cardRef={cardRef} />;
}

function MilestoneDockCard({ card, cardRef }: { card: MilestoneCard; cardRef: CardRef }) {
    const { milestones, deliverables, tasks, openInCard, upCard } = useOngoing();
    const index = milestones.findIndex((x) => x.id === card.id);
    const m = milestones[index];
    const d = deliverables.find((x) => x.id === card.deliverableId && x.milestoneId === card.id) ?? null;
    // Moving a task keeps its editor open, with back navigation to its original place.
    const t = tasks.find((x) => x.id === card.taskId) ?? null;
    if (!m) return null;

    const go = (deliverableId: string | null, taskId: string | null) => openInCard(m.id, deliverableId, taskId);
    const depth = t ? 2 : d ? 1 : 0;
    const back = depth > 0 ? {
        name: t && d ? d.title : `${index + 1} ${m.title}`,
        kind: t && d ? "deliverable" : "milestone",
        onClick: () => upCard(card.id),
    } : undefined;

    return (
        <CardFrame
            id={card.id}
            cardRef={cardRef}
            label={m.title}
            heading={`Milestone ${index + 1}`}
            depth={depth}
            contentKey={t ? `t:${t.id}` : d ? `d:${d.id}` : "m"}
            back={back}
        >
            {t ? (
                <TaskBody task={t} />
            ) : d ? (
                <DeliverableBody d={d} onOpenTask={(id) => go(d.id, id)} />
            ) : (
                <MilestoneBody m={m} onOpen={go} />
            )}
        </CardFrame>
    );
}

function TaskDockCard({ card, cardRef }: { card: TaskCard; cardRef: CardRef }) {
    const { tasks, finishNewTask, closeCard, saving } = useOngoing();
    const task = tasks.find((t) => t.id === card.taskId);
    const creating = card.taskId === null;
    return (
        <CardFrame
            id={card.id}
            cardRef={cardRef}
            label={creating ? "New task" : task?.title ?? "Task"}
            heading={creating ? "New task" : "Task"}
            depth={creating ? 0 : 1}
            contentKey={card.taskId ?? "new"}
        >
            {creating ? (
                <NewTask initialLocation={card.initialLocation} onCreated={(id) => finishNewTask(card.id, id)} onDiscard={() => closeCard(card.id)} />
            ) : task ? (
                <TaskBody task={task} />
            ) : (
                <p className="px-5 pb-6 text-[13px] text-muted-foreground">{saving ? "Loading task…" : "Task unavailable."}</p>
            )}
        </CardFrame>
    );
}

function CardFrame({ id, cardRef, label, heading, depth, contentKey, back, children }: {
    id: string;
    cardRef: CardRef;
    label: string;
    heading: string;
    depth: number;
    contentKey: string;
    back?: { name: string; kind: string; onClick: () => void };
    children: React.ReactNode;
}) {
    const { cards, activeCard, setTouched, closeCard } = useOngoing();
    const swipe = useSwipeDown("article", () => closeCard(id));
    const active = activeCard === id;
    const tabCloses = !back;

    return (
        <article
            ref={cardRef}
            data-depth={depth}
            aria-label={label}
            style={{ "--card-w": `${CARD_WIDTH}px` } as React.CSSProperties}
            onPointerDown={() => setTouched(id)}
            onFocusCapture={() => setTouched(id)}
            className={cn(
                "pointer-events-auto flex h-[min(36rem,calc(70dvh/var(--hub-scale)))] w-(--card-w) shrink-0 max-sm:w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-[0_-10px_40px_-12px_rgba(0,0,0,0.25)] ring-1 transition-shadow",
                active && cards.length > 1 ? "ring-primary/30" : "ring-black/[0.07]",
            )}
        >
            {/* On touch screens the header is also a handle for dragging the card closed. */}
            <div {...swipe} className="shrink-0 touch-none">
                <span aria-hidden className="mx-auto mt-2 -mb-1 hidden h-1 w-9 rounded-full bg-black/15 pointer-coarse:block" />
                <header className="flex h-12 shrink-0 items-center gap-2 pr-2.5 pl-3">
                    {back ? (
                        <button
                            type="button"
                            onClick={back.onClick}
                            aria-label={`Back to the ${back.kind}, ${back.name}`}
                            title={`Back to the ${back.kind}`}
                            className={cn("group/back inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-secondary px-2.5 text-[13px] font-medium transition hover:bg-black/[0.08]", active && "any-pointer-fine:pr-1.5")}
                        >
                            <ArrowLeftIcon className="size-4 shrink-0 transition group-hover/back:-translate-x-0.5" />
                            <span className="truncate">{back.name}</span>
                            {active && <Kbd className="ml-0.5">Tab</Kbd>}
                        </button>
                    ) : (
                        <span className="px-1.5 text-[12px] text-muted-foreground">{heading}</span>
                    )}
                    <span className="flex-1" />
                    <button
                        type="button"
                        onClick={() => closeCard(id)}
                        aria-label={`Close ${label}`}
                        title={active ? (tabCloses ? "Close (Esc or Tab)" : "Close (Esc)") : "Close"}
                        className={cn(
                            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground",
                            active && "any-pointer-fine:pl-1.5",
                        )}
                    >
                        {active && <Kbd>Esc{tabCloses && <> <span className="text-muted-foreground/50">|</span> Tab</>}</Kbd>}
                        <XIcon className="size-4" />
                    </button>
                </header>
            </div>
            <div data-card-body key={contentKey} className="flex min-h-0 min-w-0 flex-1 flex-col wrap-anywhere">
                {children}
            </div>
        </article>
    );
}

// a milestone: its deliverables to go into, and its own tasks
function MilestoneBody({ m, onOpen }: { m: Milestone; onOpen: (deliverableId: string | null, taskId: string | null) => void }) {
    const { project, deliverables, tasks, files, canUpload } = useOngoing();
    const ownFiles = files.filter((f) => f.scope === "milestone" && f.milestoneId === m.id);
    const own = deliverables.filter((d) => d.milestoneId === m.id).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
    const delivered = own.filter((d) => d.completedAt).length;
    const ownTasks = sortTasks(tasks.filter((t) => t.milestoneId === m.id && !t.deliverableId));
    const open = ownTasks.filter((t) => t.status === "ongoing");
    const finished = ownTasks.filter((t) => t.status !== "ongoing");
    const [showDone, setShowDone] = useState(false);

    return (
        <div className="min-w-0 flex-1 overflow-y-auto wrap-anywhere px-6 pt-1 pb-6">
            <h2 className="text-[22px] leading-tight font-semibold tracking-tight">{m.title}</h2>
            {m.description && <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-[13px] text-muted-foreground">{m.description}</p>}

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
                <AddTaskLine milestoneId={m.id} />
            </div>
            {(ownFiles.length > 0 || canUpload) && (
                <>
                    <SheetLabel className="mt-6">Files</SheetLabel>
                    <div className="flex flex-wrap gap-1.5">
                        {ownFiles.map((f) => <FileChip key={f.id} file={f} />)}
                        {canUpload && <AddFile target={{ projectId: project.id, scope: "milestone", milestoneId: m.id }} />}
                    </div>
                </>
            )}
        </div>
    );
}

// one deliverable in a milestone card: delivered or not, and its tasks done
// by the arrow; the count goes red while one is late. A late deliverable shows
// the day it was due, so the card says which one made the milestone late
function DeliverableLine({ d, onOpen }: { d: Deliverable; onOpen: () => void }) {
    const { tasks, isLate, isBehind } = useOngoing();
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
            {isBehind(d) && <Pill tone="warning" className="shrink-0">{fmtShort(d.end)}</Pill>}
            <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
    );
}

// a line under the title only when there's something to say: delivered, or not started
function Standing({ d }: { d: Deliverable }) {
    const { today } = useOngoing();
    const text =
        d.completedAt ? <span className="text-success">Delivered {fmtShort(nyDay(d.completedAt))}</span>
        : d.start > today ? <>Starts {fmtShort(d.start)}</>
        : null;
    return text && <span className="block truncate text-[12px] text-muted-foreground">{text}</span>;
}
