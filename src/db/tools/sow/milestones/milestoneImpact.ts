import { createHash } from "node:crypto";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { files, milestoneDeliverables, sowMilestones, tasks } from "../../../schema";
import type { Executor } from "../../types/executor";

// Everything removing a milestone deletes: the database cascades from the
// milestone to its deliverables, tasks (deliverable tasks carry milestone_id
// too) and files (milestone and deliverable files carry milestone_id, task
// files hang off their task). The preview shows this list; removeMilestone
// collects it again and compares tokens, so nobody deletes more than they saw

export type MilestoneImpact = {
    milestone: { id: string; title: string };
    deliverables: { id: string; title: string }[];
    tasks: { taskNo: string; title: string }[];
    // pasted links included: their rows are deleted too, they just have no Drive file
    files: { id: string; name: string; driveFileId: string | null }[];
};

type Input = { projectId: string; milestoneId: string };

// lock: inside removeMilestone's transaction, lock the milestone and its tasks
// (FOR UPDATE) so no task or file can be added under them until it commits
export async function milestoneImpact(ex: Executor, input: Input, lock = false) {
    const { projectId, milestoneId } = input;

    const milestoneQuery = ex.select({ id: sowMilestones.id, title: sowMilestones.title })
        .from(sowMilestones)
        .where(and(eq(sowMilestones.projectId, projectId), eq(sowMilestones.id, milestoneId)));
    const [milestone] = await (lock ? milestoneQuery.for("update") : milestoneQuery);
    if (!milestone)
        return { ok: false as const, res: "milestone_not_found" as const };

    const tasksQuery = ex.select({ taskNo: tasks.taskNo, title: tasks.title })
        .from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.milestoneId, milestoneId)));
    const [deliverableRows, taskRows] = await Promise.all([
        ex.select({ id: milestoneDeliverables.id, title: milestoneDeliverables.title })
            .from(milestoneDeliverables)
            .where(and(eq(milestoneDeliverables.projectId, projectId), eq(milestoneDeliverables.milestoneId, milestoneId)))
            .orderBy(asc(milestoneDeliverables.position)),
        lock ? tasksQuery.for("update") : tasksQuery,
    ]);

    // after the tasks, since task files are found through them
    const fileRows = await ex.select({ id: files.id, name: files.name, driveFileId: files.driveFileId })
        .from(files)
        .where(and(
            eq(files.projectId, projectId),
            or(
                eq(files.milestoneId, milestoneId),
                taskRows.length > 0 ? inArray(files.taskNo, taskRows.map((t) => t.taskNo)) : undefined,
            ),
        ));

    const impact: MilestoneImpact = { milestone, deliverables: deliverableRows, tasks: taskRows, files: fileRows };
    return { ok: true as const, res: impact };
}

// what needsConfirm and impactToken look at, so a deliverable's impact
// (deliverableImpact.ts, no deliverables under it) works with them too
type Removal = {
    deliverables?: { id: string }[];
    tasks: { taskNo: string }[];
    files: { id: string }[];
};

// a plain draft is only milestones and deliverables; the Undo toast is enough.
// Work under them (tasks, files) needs the typed confirm and a token
export function needsConfirm(impact: Removal) {
    return impact.tasks.length > 0 || impact.files.length > 0;
}

// A fingerprint of what would be deleted: the ids, tagged by kind and sorted
// (the database doesn't promise an order), hashed with sha256. The same rows
// always give the same token; any row added or removed gives a different one.
// Not a secret: it only shows the caller's view of the rows is current
export function impactToken(impact: Removal) {
    const ids = [
        ...(impact.deliverables ?? []).map((d) => `d:${d.id}`),
        ...impact.tasks.map((t) => `t:${t.taskNo}`),
        ...impact.files.map((f) => `f:${f.id}`),
    ].sort();
    return createHash("sha256").update(ids.join("\n")).digest("hex");
}
