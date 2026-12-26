"use client";

import { useState } from "react";
import { Pill } from "@/components/brand";
import { cn } from "@/lib/utils";
import { compactRange, fmtShort } from "../_sow/dates";
import type { Deliverable } from "./data";
import { useOngoing } from "./store";
import { nyDay } from "@/domain/checkIns";
import { AddFile } from "./file-add";
import { AddTaskLine, Check, FileChip, SheetLabel, ShowDone, TaskRow, sortTasks } from "./bits";

// the deliverable's one status, in words
export function DeliverableStatus({ d }: { d: Deliverable }) {
    const { isBehind, isCurrent } = useOngoing();
    if (d.completedAt) return <Pill tone="success">Delivered {fmtShort(nyDay(d.completedAt))}</Pill>;
    if (isBehind(d)) return <Pill tone="warning">Was due {fmtShort(d.end)}</Pill>;
    if (isCurrent(d)) return <Pill tone="accent">Due {fmtShort(d.end)}</Pill>;
    return <Pill>Starts {fmtShort(d.start)}</Pill>;
}

// One deliverable, shown in its milestone's card in the dock (dock.tsx):
// whether it's delivered, its tasks, its files. A task opens in the same card
export function DeliverableBody({ d, onOpenTask }: { d: Deliverable; onOpenTask: (id: string) => void }) {
    const { project, tasks, files, toggleDeliverable, canManage, canUpload } = useOngoing();
    const mine = sortTasks(tasks.filter((t) => t.deliverableId === d.id));
    const open = mine.filter((t) => t.status === "ongoing");
    const finished = mine.filter((t) => t.status !== "ongoing");
    const ownFiles = files.filter((f) => f.deliverableId === d.id);
    const delivered = !!d.completedAt;
    // once nothing is left to do, the finished tasks are what there is to see
    const [showDone, setShowDone] = useState(delivered || open.length === 0);

    return (
        <div className="min-w-0 flex-1 overflow-y-auto wrap-anywhere px-6 pt-2 pb-8">
            <h2 className="text-[22px] leading-tight font-semibold tracking-tight">{d.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                <DeliverableStatus d={d} />
                <span className="tabular-nums">{compactRange(d.start, d.end)}</span>
            </div>
            {d.description && <p className="mt-4 whitespace-pre-wrap wrap-anywhere text-[14px] leading-relaxed text-foreground/80">{d.description}</p>}

            {/* PM / e-board: marks the SOW deliverable delivered */}
            <label className={cn("mt-5 flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] ring-1 ring-black/[0.07] transition hover:bg-secondary/60", delivered && "bg-success/5 ring-success/20")}>
                <Check square checked={delivered} label={delivered ? "Mark not delivered" : "Mark delivered"} disabled={!canManage} onChange={() => toggleDeliverable(d)} />
                {delivered ? "Delivered to the client" : "Mark as delivered to the client"}
            </label>

            <SheetLabel className="mt-7">Tasks {mine.length > 0 && <span className="normal-case">· {finished.length} of {mine.length} finished</span>}</SheetLabel>
            <ul className="-mx-2">
                {open.map((t) => <TaskRow key={t.id} task={t} onOpen={onOpenTask} />)}
                {showDone && finished.map((t) => <TaskRow key={t.id} task={t} onOpen={onOpenTask} />)}
            </ul>
            <div className="-mx-2">
                <ShowDone count={finished.length} open={showDone} onToggle={() => setShowDone((v) => !v)} />
                <AddTaskLine milestoneId={d.milestoneId} deliverableId={d.id} />
            </div>

            <SheetLabel className="mt-7">Files</SheetLabel>
            <div className="flex flex-wrap items-center gap-1.5">
                {ownFiles.map((f) => <FileChip key={f.id} file={f} />)}
                {canUpload && <AddFile target={{ projectId: project.id, scope: "deliverable", milestoneId: d.milestoneId, deliverableId: d.id }} label={ownFiles.length ? "Add" : "Add file"} />}
            </div>
        </div>
    );
}
