"use client";

import { createContext, use, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { checkInDue, collectDone, weekOfForSubmit } from "@/domain/checkIns";
import * as data from "./data";
import type { CheckInStatus, Deliverable, MockCheckIn, Task } from "./data";

// Local state standing in for the server: edits live until a reload.
// In the real page each mutator is a server action

export type View = "plan" | "tasks" | "files" | "checkins";
export type TaskFilter = {
    who: string; // "all", "none" (unassigned) or a member id
    show: "open" | "late" | "done" | "all";
};

export const isLate = (t: Task) => t.status === "ongoing" && !!t.deadline && t.deadline < data.TODAY;
export const isBehind = (d: Deliverable) => !d.completedAt && d.end < data.TODAY;
export const isCurrent = (d: Deliverable) => !d.completedAt && d.start <= data.TODAY && data.TODAY <= d.end;
// started and not delivered: what the plan opens on
export const isActive = (d: Deliverable) => !d.completedAt && d.start <= data.TODAY;

// a card in the plan's dock: a milestone, opened down to one of its
// deliverables and then one task
export type DockCard = { milestoneId: string; deliverableId: string | null; taskId: string | null };
export const MAX_CARDS = 3;

// The dock's sizes in px, which dock.tsx lays the cards out by: a card, the
// gap between two, the dock's side padding, and the hub's sidebar
// (components/hub/drawer.tsx, in the page from lg, 64rem, up)
export const CARD_WIDTH = 432;
export const CARD_GAP = 12;
const DOCK_PADDING = 32;
const SIDEBAR = 240;

// how many cards fit side by side in the window, at least one and at most MAX_CARDS
function cardsThatFit() {
    const sidebar = window.matchMedia("(min-width: 64rem)").matches ? SIDEBAR : 0;
    const room = window.innerWidth - sidebar - DOCK_PADDING;
    return Math.max(1, Math.min(MAX_CARDS, Math.floor((room + CARD_GAP) / (CARD_WIDTH + CARD_GAP))));
}
const onResize = (cb: () => void) => {
    window.addEventListener("resize", cb);
    return () => window.removeEventListener("resize", cb);
};

export const personName = (id: string) => data.team.find((m) => m.id === id)?.name ?? "Someone";

// the mock's "now": 3 PM in New York on TODAY; a done day counts as noon there
const NOW = new Date(`${data.TODAY}T20:00:00Z`);
const noon = (day: string) => new Date(`${day}T17:00:00Z`);

// the milestones with work under way; if none, the first unfinished one
function activeMilestones(deliverables: Deliverable[]) {
    const active = data.milestones.filter((m) => deliverables.some((d) => d.milestoneId === m.id && isActive(d)));
    if (active.length) return active.map((m) => m.id);
    const next = data.milestones.find((m) => deliverables.some((d) => d.milestoneId === m.id && !d.completedAt));
    return next ? [next.id] : [data.milestones[0].id];
}

export type CheckInFields = {
    status: CheckInStatus;
    report: string;
    blockers: string;
    lastClientContact: string;
    keep: Set<string>; // "kind:id" of the done items left ticked
};

function useMockState() {
    const [tasks, setTasks] = useState(data.tasks);
    const [deliverables, setDeliverables] = useState(data.deliverables);
    const [files] = useState(data.files);
    const [checkIns, setCheckIns] = useState(data.checkIns);

    const [view, setView] = useState<View>("plan");
    const [filter, setFilter] = useState<TaskFilter>({ who: "all", show: "open" });

    // panels from the right, over the page
    const [openTaskId, setOpenTaskId] = useState<string | null>(null);
    const [checkInOpen, setCheckInOpen] = useState(false);
    const [detailsOpen, setDetailsOpen] = useState(false);

    // the dock under the plan. Opens on the milestones with work under way
    const [allCards, setCards] = useState<DockCard[]>(() =>
        activeMilestones(data.deliverables).slice(0, MAX_CARDS).map((id) => ({ milestoneId: id, deliverableId: null, taskId: null })),
    );
    // the dock measures its cards just before they change, so it can animate them (dock.tsx)
    const beforeDockChangeRef = useRef<(() => void) | null>(null);

    // as many cards as fit the window. On the server, and until the page is
    // up, that's MAX_CARDS; past what fits, the newest are the ones shown
    const fit = useSyncExternalStore(onResize, cardsThatFit, () => MAX_CARDS);
    const cards = useMemo(() => allCards.slice(-fit), [allCards, fit]);
    // a window made narrower closes the oldest cards for good, so widening it
    // again doesn't bring them back. Measured first, so they drop out and the rest slide
    useEffect(() => {
        const trim = () => {
            const n = cardsThatFit();
            beforeDockChangeRef.current?.();
            setCards((list) => (list.length > n ? list.slice(-n) : list));
        };
        window.addEventListener("resize", trim);
        return () => window.removeEventListener("resize", trim);
    }, []);

    // the card Tab and Esc act on: the last one opened, moved in or clicked;
    // once that one closes, the newest left
    const [touched, setTouched] = useState<string | null>(null);
    const activeCard = cards.some((c) => c.milestoneId === touched) ? touched : (cards.at(-1)?.milestoneId ?? null);

    // every change starts from the cards on screen, so ones hidden for lack of room go
    function changeDock(next: (list: DockCard[]) => DockCard[]) {
        beforeDockChangeRef.current?.();
        setCards((list) => next(list.slice(-fit)));
    }
    // a click on a milestone opens its card at the end of the dock, or closes it.
    // Past what fits the window, the oldest one goes
    function toggleCard(milestoneId: string) {
        setTouched(milestoneId);
        changeDock((list) =>
            list.some((c) => c.milestoneId === milestoneId)
                ? list.filter((c) => c.milestoneId !== milestoneId)
                : [...list, { milestoneId, deliverableId: null, taskId: null }].slice(-fit),
        );
    }
    // show a deliverable or task in its milestone's card, opening the card if it isn't
    function openInCard(milestoneId: string, deliverableId: string | null, taskId: string | null) {
        const card = { milestoneId, deliverableId, taskId };
        setTouched(milestoneId);
        changeDock((list) =>
            list.some((c) => c.milestoneId === milestoneId)
                ? list.map((c) => (c.milestoneId === milestoneId ? card : c))
                : [...list, card].slice(-fit),
        );
    }
    function closeCard(milestoneId: string) {
        changeDock((list) => list.filter((c) => c.milestoneId !== milestoneId));
    }
    // one level up: a task to its deliverable (or its milestone), a deliverable
    // to its milestone. False when the card is already at its milestone
    function upCard(milestoneId: string) {
        const c = cards.find((x) => x.milestoneId === milestoneId);
        if (!c || (!c.taskId && !c.deliverableId)) return false;
        openInCard(milestoneId, c.taskId ? c.deliverableId : null, null);
        return true;
    }

    function updateTask(id: string, patch: Partial<Task>) {
        setTasks((list) => list.map((t) => {
            if (t.id !== id) return t;
            const next = { ...t, ...patch };
            // the real tool sets completedAt when a task is marked done, and clears it otherwise
            if (patch.status) next.completedAt = patch.status === "completed" ? (t.completedAt ?? data.TODAY) : null;
            return next;
        }));
    }
    function addTask(fields: Pick<Task, "title" | "milestoneId" | "deliverableId">) {
        const id = `new-${Date.now()}`;
        setTasks((list) => [...list, { id, description: "", deadline: null, status: "ongoing", completedAt: null, assignees: [], ...fields }]);
        return id;
    }
    function removeTask(id: string) {
        const task = tasks.find((t) => t.id === id);
        setTasks((list) => list.filter((t) => t.id !== id));
        setOpenTaskId(null);
        if (task) toast(`Deleted "${task.title}"`, { action: { label: "Undo", onClick: () => setTasks((list) => [...list, task]) } });
    }
    function toggleDeliverable(id: string) {
        setDeliverables((list) => list.map((d) => (d.id === id ? { ...d, completedAt: d.completedAt ? null : data.TODAY } : d)));
    }
    // from the header (its chips, the team list, the status pill): a tab,
    // scrolled into view so what was asked for is on screen (work.tsx's #work)
    function showView(v: View) {
        setView(v);
        requestAnimationFrame(() => document.getElementById("work")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    // the Tasks tab, filtered
    function showTasks(f: Partial<TaskFilter>) {
        setFilter((cur) => ({ ...cur, ...f }));
        showView("tasks");
    }
    // from the header or the Files tab: back to the plan, the deliverable in its card
    function showDeliverable(id: string) {
        const d = deliverables.find((x) => x.id === id);
        if (!d) return;
        setView("plan");
        openInCard(d.milestoneId, d.id, null);
    }

    // ---- check-ins, on the same rules as the real ones (src/domain/checkIns.ts) ----

    const weeksDone = checkIns.map((c) => c.weekOf);
    const due = checkInDue(data.TODAY, data.project.signedAt, weeksDone);
    const latestCheckIn = [...checkIns].sort((a, b) => b.weekOf.localeCompare(a.weekOf))[0] ?? null;
    // the Friday a check-in sent now would count for
    const nextWeekOf = weekOfForSubmit(data.TODAY, data.project.signedAt, weeksDone);
    const previous = [...checkIns].filter((c) => c.weekOf < nextWeekOf).sort((a, b) => b.weekOf.localeCompare(a.weekOf))[0] ?? null;
    // what the form suggests as done: finished since the previous check-in
    const suggestedDone = collectDone(
        tasks.map((t) => ({ taskNo: t.id, title: t.title, status: t.status, completedAt: t.completedAt ? noon(t.completedAt) : null })),
        deliverables.map((d) => ({ id: d.id, title: d.title, completedAt: d.completedAt ? noon(d.completedAt) : null })),
        previous ? new Date(previous.submittedAt) : null,
        NOW,
    );

    function submitCheckIn(f: CheckInFields) {
        if (weeksDone.includes(nextWeekOf)) {
            toast("This week's check-in was already sent; add to it instead");
            return false;
        }
        const row: MockCheckIn = {
            id: `c-${Date.now()}`,
            weekOf: nextWeekOf,
            status: f.status,
            report: f.report.trim() || null,
            blockers: f.blockers.trim() || null,
            lastClientContact: f.lastClientContact,
            done: suggestedDone.filter((d) => f.keep.has(`${d.kind}:${d.id}`)),
            submittedAt: NOW.toISOString(),
            authorId: "maya",
        };
        setCheckIns((list) => [...list, row]);
        toast("Check-in sent");
        return true;
    }
    // the server prepends "Added later: " and adds it after a blank line
    function appendCheckIn(id: string, add: { report: string; blockers: string }) {
        const join = (old: string | null, text: string) =>
            text.trim() ? [old, `Added later: ${text.trim()}`].filter(Boolean).join("\n\n") : old;
        setCheckIns((list) => list.map((c) => (c.id === id ? { ...c, report: join(c.report, add.report), blockers: join(c.blockers, add.blockers) } : c)));
    }

    // the mock has no Drive
    function notWired(what: string) {
        toast(`${what}: not wired up in the mock`);
    }

    return {
        ...data,
        tasks, deliverables, files, checkIns,
        view, setView, filter, setFilter,
        cards, activeCard, setTouched, beforeDockChangeRef, toggleCard, openInCard, closeCard, upCard,
        openTaskId, setOpenTaskId,
        checkInOpen, setCheckInOpen, detailsOpen, setDetailsOpen,
        updateTask, addTask, removeTask, toggleDeliverable, showView, showTasks, showDeliverable,
        due, latestCheckIn, nextWeekOf, previous, suggestedDone, submitCheckIn, appendCheckIn,
        notWired,
    };
}

type Mock = ReturnType<typeof useMockState>;
const MockContext = createContext<Mock | null>(null);

export function MockProvider({ children }: { children: React.ReactNode }) {
    return <MockContext value={useMockState()}>{children}</MockContext>;
}

export function useMock() {
    const m = use(MockContext);
    if (!m) throw new Error("useMock outside <MockProvider>");
    return m;
}

// where a task sits: "Build › Recruitment playbook", "Build", or "Project-wide"
export function useTaskPlace() {
    const { milestones, deliverables } = useMock();
    return (t: Pick<Task, "milestoneId" | "deliverableId">) => {
        const m = milestones.find((x) => x.id === t.milestoneId);
        const d = deliverables.find((x) => x.id === t.deliverableId);
        if (d && m) return `${m.title} › ${d.title}`;
        if (m) return m.title;
        return "Project-wide";
    };
}
