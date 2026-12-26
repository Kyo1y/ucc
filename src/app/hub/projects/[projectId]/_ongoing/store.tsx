"use client";

import { createContext, use, useEffect, useMemo, useOptimistic, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { checkInDue, collectDone } from "@/domain/checkIns";
import { pageZoom } from "@/lib/utils";
import { createTaskAction } from "../../actions/tasks/createTask";
import { updateTaskAction } from "../../actions/tasks/updateTask";
import { deleteTaskAction } from "../../actions/tasks/deleteTask";
import { previewDeleteTaskAction } from "../../actions/tasks/previewDeleteTask";
import { assignToTaskAction } from "../../actions/taskMembers/assignToTask";
import { removeFromTaskAction } from "../../actions/taskMembers/removeFromTask";
import { updateDeliverableStatusAction } from "../../actions/sow/deliverables/updateDeliverableStatus";
import { submitCheckInAction } from "../../actions/checkIns/submitCheckIn";
import { appendCheckInAction } from "../../actions/checkIns/appendCheckIn";
import { removeWithUndo, useSave } from "../_sow/ui";
import type { RemovalTarget } from "../_sow/confirm-removal";
import type { CheckInStatus, Deliverable, OngoingData, Task } from "./data";

export type View = "plan" | "tasks" | "files" | "checkins";
export type TaskFilter = {
    who: string;
    show: "open" | "late" | "done" | "all";
};

export type MilestoneCard = { id: string; kind: "milestone"; deliverableId: string | null; taskId: string | null };
export type TaskCard = { id: string; kind: "task" } & (
    { taskId: string } | { taskId: null; initialLocation: Pick<Task, "milestoneId" | "deliverableId"> }
);
export type DockCard = MilestoneCard | TaskCard;
const MAX_CARDS = 3;
export const CARD_WIDTH = 432;
export const CARD_GAP = 12;
const DOCK_PADDING = 32;
const SIDEBAR = 240;

function cardsThatFit() {
    const sidebar = window.matchMedia("(min-width: 64rem)").matches ? SIDEBAR : 0;
    const room = window.innerWidth / pageZoom() - sidebar - DOCK_PADDING;
    return Math.max(1, Math.min(MAX_CARDS, Math.floor((room + CARD_GAP) / (CARD_WIDTH + CARD_GAP))));
}
const onResize = (cb: () => void) => {
    window.addEventListener("resize", cb);
    return () => window.removeEventListener("resize", cb);
};

type TaskFields = Pick<Task, "title" | "description" | "deadline" | "status" | "milestoneId" | "deliverableId">;
type CheckInFields = {
    status: CheckInStatus;
    report: string;
    blockers: string;
    lastClientContact: string;
    keep: Set<string>;
};

// the same cards showDeliverable and openTask open
function cardsOnLoad({ openOnLoad, deliverables, tasks }: OngoingData): DockCard[] {
    const d = deliverables.find((x) => x.id === openOnLoad?.deliverable);
    if (d) return [{ id: d.milestoneId, kind: "milestone", deliverableId: d.id, taskId: null }];
    const t = tasks.find((x) => x.id === openOnLoad?.task);
    if (t) return [{ id: `task:${t.id}`, kind: "task", taskId: t.id }];
    return [];
}

function useOngoingState(data: OngoingData) {
    const { project, today, canManage, memberId } = data;
    const projectId = project.id;
    const [saveState, save] = useSave();
    const [optimisticTasks, patchTasks] = useOptimistic(data.tasks, (list, patch: (task: Task) => Task) => list.map(patch));
    const [deliverables, patchDeliverables] = useOptimistic(data.deliverables, (list, patch: { id: string; completedAt: Date | null }) =>
        list.map((d) => d.id === patch.id ? { ...d, completedAt: patch.completedAt } : d),
    );
    const [hiddenTasks, setHiddenTasks] = useState<Set<string>>(() => new Set());
    const tasks = optimisticTasks.filter((t) => !hiddenTasks.has(t.id));

    // once the project is finished nothing left open on it counts as late
    const isLate = (t: Task) => !data.completed && t.status === "ongoing" && !!t.deadline && t.deadline < today;
    const isBehind = (d: Deliverable) => !data.completed && !d.completedAt && d.end < today;
    const isCurrent = (d: Deliverable) => !d.completedAt && d.start <= today && today <= d.end;
    const personName = (id: string | null) => data.people.find((m) => m.id === id)?.name ?? "Former member";
    const canEditTask = (task: Task) => !data.completed && (canManage || task.assignees.includes(memberId));

    const lateTasksOnLoad = !!data.openOnLoad?.lateTasks;
    const [view, setCurrentView] = useState<View>(lateTasksOnLoad ? "tasks" : "plan");
    const [filter, setFilter] = useState<TaskFilter>({ who: "all", show: lateTasksOnLoad ? "late" : "open" });
    const [checkInOpen, setCheckInOpen] = useState(!!data.openOnLoad?.checkIn && canManage);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [removal, setRemoval] = useState<RemovalTarget | null>(null);

    // Dock state belongs to this mounted view only. A fresh page starts closed,
    // unless a link asked for a deliverable or task.
    const [allCards, setCards] = useState<DockCard[]>(() => cardsOnLoad(data));
    const beforeDockChangeRef = useRef<(() => void) | null>(null);
    const nextDraftId = useRef(0);
    const fit = useSyncExternalStore(onResize, cardsThatFit, () => MAX_CARDS);
    const cards = useMemo(
        () => allCards.slice(-fit).filter((card) => card.kind === "task" || view === "plan"),
        [allCards, fit, view],
    );
    useEffect(() => {
        const trim = () => {
            const n = cardsThatFit();
            beforeDockChangeRef.current?.();
            setCards((list) => list.length > n ? list.slice(-n) : list);
        };
        window.addEventListener("resize", trim);
        return () => window.removeEventListener("resize", trim);
    }, []);
    // a link's ?deliverable=, ?task=, ?tasks= or ?checkin opens things once (see
    // openOnLoad); drop them from the address so a reload starts fresh
    useEffect(() => {
        const url = new URL(window.location.href);
        const keys = ["deliverable", "task", "tasks", "checkin"];
        if (!keys.some((k) => url.searchParams.has(k))) return;
        keys.forEach((k) => url.searchParams.delete(k));
        url.hash = "";
        window.history.replaceState(null, "", url);
    }, []);

    const [touched, setTouched] = useState<string | null>(null);
    const activeCard = cards.some((c) => c.id === touched) ? touched : (cards.at(-1)?.id ?? null);

    function setView(next: View) {
        if (next === view) return;
        beforeDockChangeRef.current?.();
        setCurrentView(next);
    }

    function changeDock(next: (list: DockCard[]) => DockCard[]) {
        beforeDockChangeRef.current?.();
        setCards((list) => next(list.slice(-fit)).slice(-fit));
    }

    function toggleCard(milestoneId: string) {
        setTouched(milestoneId);
        changeDock((list) =>
            list.some((c) => c.id === milestoneId)
                ? list.filter((c) => c.id !== milestoneId)
                : [...list, { id: milestoneId, kind: "milestone", deliverableId: null, taskId: null }],
        );
    }

    function openInCard(milestoneId: string, deliverableId: string | null, taskId: string | null) {
        // Focus a task already on screen instead of opening a second editor for it.
        const existing = taskId && cards.find((c) => c.taskId === taskId && c.id !== milestoneId);
        if (existing) return setTouched(existing.id);
        const card: MilestoneCard = { id: milestoneId, kind: "milestone", deliverableId, taskId };
        setTouched(milestoneId);
        changeDock((list) =>
            list.some((c) => c.id === milestoneId)
                ? list.map((c) => c.id === milestoneId ? card : c)
                : [...list, card],
        );
    }

    function openTask(taskId: string) {
        const existing = cards.find((c) => c.taskId === taskId);
        if (existing) return setTouched(existing.id);
        const card: TaskCard = { id: `task:${taskId}`, kind: "task", taskId };
        setTouched(card.id);
        // A task opened outside Plan may have been open in a hidden milestone card.
        changeDock((list) => [
            ...list.map((c) => c.kind === "milestone" && c.taskId === taskId ? { ...c, taskId: null } : c),
            card,
        ]);
    }

    function openNewTask(initialLocation: Pick<Task, "milestoneId" | "deliverableId"> = { milestoneId: null, deliverableId: null }) {
        if (!canManage) return;
        const existing = cards.find((c) => c.kind === "task" && c.taskId === null);
        if (existing) return setTouched(existing.id);
        const card: TaskCard = { id: `draft:${++nextDraftId.current}`, kind: "task", taskId: null, initialLocation };
        setTouched(card.id);
        changeDock((list) => [...list, card]);
    }

    function finishNewTask(cardId: string, taskId: string) {
        // Keep the draft's dock in place as the saved task replaces its form.
        changeDock((list) => list.map((c) => c.id === cardId && c.kind === "task" && c.taskId === null ? { id: c.id, kind: "task", taskId } : c));
    }

    function closeCard(cardId: string) {
        changeDock((list) => list.filter((c) => c.id !== cardId));
    }

    function upCard(cardId: string) {
        const c = cards.find((x) => x.id === cardId);
        if (!c || c.kind !== "milestone") return false;
        const task = tasks.find((t) => t.id === c.taskId);
        if (!task && !c.deliverableId) return false;
        openInCard(c.id, task ? c.deliverableId : null, null);
        return true;
    }

    function updateTask(id: string, patch: Partial<TaskFields>) {
        const task = tasks.find((t) => t.id === id);
        if (!task || !canEditTask(task)) return;
        return save(() => updateTaskAction({ projectId, taskNo: id, ...patch }), {
            optimistic: () => patchTasks((t) => t.id === id ? {
                ...t,
                ...patch,
                completedAt: patch.status === undefined ? t.completedAt : patch.status === "completed" ? t.completedAt ?? new Date() : null,
            } : t),
        });
    }

    async function addTask(fields: Pick<Task, "title" | "milestoneId" | "deliverableId"> & Partial<Pick<Task, "description" | "deadline" | "assignees">>) {
        if (!canManage) return;
        let id: string | undefined;
        await save(() => createTaskAction({ projectId, ...fields }), { onSaved: (r) => { id = r.res.taskNo; } });
        return id;
    }

    function toggleAssignee(task: Task, memberId: string) {
        if (!canManage) return;
        const assigned = task.assignees.includes(memberId);
        const input = { projectId, taskNo: task.id, memberId };
        return save(async () => assigned ? removeFromTaskAction(input) : assignToTaskAction(input), {
            optimistic: () => patchTasks((t) => t.id === task.id ? {
                ...t,
                assignees: assigned ? t.assignees.filter((id) => id !== memberId) : [...t.assignees, memberId],
            } : t),
        });
    }

    function removeTask(id: string) {
        const task = tasks.find((t) => t.id === id);
        if (!canManage || !task) return;
        const input = { projectId, taskNo: id };
        const refresh = () => previewDeleteTaskAction(input);
        const closeTask = () => {
            changeDock((list) => list
                .filter((card) => card.kind !== "task" || card.taskId !== id)
                .map((card) => card.kind === "milestone" && card.taskId === id ? { ...card, taskId: null } : card),
            );
        };

        return save(refresh, {
            onSaved: ({ res: preview }) => {
                if (preview.confirm) {
                    setRemoval({
                        kind: "task",
                        title: task.title,
                        preview,
                        refresh,
                        remove: async (token) => {
                            const result = await deleteTaskAction({ ...input, token });
                            if (result.ok) closeTask();
                            return result;
                        },
                    });
                    return;
                }

                removeWithUndo({
                    message: `Deleting "${task.title}"`,
                    hide: () => {
                        setHiddenTasks((ids) => new Set(ids).add(id));
                        closeTask();
                    },
                    restore: () => setHiddenTasks((ids) => new Set([...ids].filter((value) => value !== id))),
                    remove: () => deleteTaskAction(input),
                });
            },
        });
    }

    function toggleDeliverable(deliverable: Deliverable) {
        if (!canManage) return;
        const { id, milestoneId, completedAt } = deliverable;
        return save(() => updateDeliverableStatusAction({ projectId, milestoneId, id, completed: !completedAt }), {
            optimistic: () => patchDeliverables({ id, completedAt: completedAt ? null : new Date() }),
        });
    }

    function showView(next: View) {
        setView(next);
        requestAnimationFrame(() => document.getElementById("work")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }

    function showTasks(next: Partial<TaskFilter>) {
        setFilter((cur) => ({ ...cur, ...next }));
        showView("tasks");
    }

    function showDeliverable(id: string) {
        const d = deliverables.find((x) => x.id === id);
        if (!d) return;
        setView("plan");
        openInCard(d.milestoneId, d.id, null);
    }

    const checkIns = data.checkIns;
    const weeksDone = checkIns.map((c) => c.weekOf);
    const due = checkInDue(today, project.signedAt, weeksDone);
    const latestCheckIn = [...checkIns].sort((a, b) => b.weekOf.localeCompare(a.weekOf))[0] ?? null;
    const nextWeekOf = due.weekOf;
    const previous = [...checkIns].filter((c) => c.weekOf < nextWeekOf).sort((a, b) => b.weekOf.localeCompare(a.weekOf))[0] ?? null;
    const suggestedDone = collectDone(
        tasks.map((t) => ({ taskNo: t.id, title: t.title, status: t.status, completedAt: t.completedAt })),
        deliverables,
        previous?.submittedAt ?? null,
        data.now,
    );

    async function submitCheckIn({ keep, ...fields }: CheckInFields) {
        if (!canManage) return false;
        const kept = suggestedDone.filter((d) => keep.has(`${d.kind}:${d.id}`)).map(({ kind, id }) => ({ kind, id }));
        return save(() => submitCheckInAction({ projectId, ...fields, keep: kept }), {
            onSaved: () => toast.success("Check-in sent"),
        });
    }

    function appendCheckIn(id: string, fields: { report: string; blockers: string }) {
        if (!canManage) return;
        return save(() => appendCheckInAction({ projectId, id, ...fields }));
    }

    return {
        ...data, tasks, deliverables, isLate, isBehind, isCurrent, personName, canEditTask,
        saving: saveState === "pending",
        view, setView, filter, setFilter,
        cards, activeCard, setTouched, beforeDockChangeRef, toggleCard, openInCard, openTask, openNewTask, finishNewTask, closeCard, upCard,
        checkInOpen, setCheckInOpen, detailsOpen, setDetailsOpen, removal, setRemoval,
        updateTask, addTask, toggleAssignee, removeTask, toggleDeliverable, showView, showTasks, showDeliverable,
        due, latestCheckIn, nextWeekOf, previous, suggestedDone, submitCheckIn, appendCheckIn,
    };
}

type Ongoing = ReturnType<typeof useOngoingState>;
const OngoingContext = createContext<Ongoing | null>(null);

export function OngoingProvider({ data, children }: { data: OngoingData; children: React.ReactNode }) {
    return <OngoingContext value={useOngoingState(data)}>{children}</OngoingContext>;
}

export function useOngoing() {
    const value = use(OngoingContext);
    if (!value) throw new Error("useOngoing outside <OngoingProvider>");
    return value;
}

export function useTaskPlace() {
    const { milestones, deliverables } = useOngoing();
    return (task: Task) => {
        const milestone = milestones.find((m) => m.id === task.milestoneId);
        const deliverable = deliverables.find((d) => d.id === task.deliverableId && d.milestoneId === task.milestoneId);
        return milestone ? deliverable ? `${milestone.title} › ${deliverable.title}` : milestone.title : "Project-wide";
    };
}
