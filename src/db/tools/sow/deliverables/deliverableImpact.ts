import { and, eq, inArray, or } from "drizzle-orm";
import { files, milestoneDeliverables, tasks } from "../../../schema";
import type { Executor } from "../../types/executor";

// Everything removing a deliverable deletes: the database cascades from the
// deliverable to its tasks and files (deliverable files carry deliverable_id,
// task files hang off their task). Same idea as milestoneImpact.ts: the
// preview shows this list, removeDeliverable collects it again and compares
// tokens (needsConfirm and impactToken from there work on this too)

export type DeliverableImpact = {
    deliverable: { id: string; title: string };
    tasks: { taskNo: string; title: string }[];
    // pasted links included: their rows are deleted too, they just have no Drive file
    files: { id: string; name: string; driveFileId: string | null }[];
};

type Input = { projectId: string; milestoneId: string; deliverableId: string };

// lock: inside removeDeliverable's transaction, lock the deliverable and its
// tasks (FOR UPDATE) so no task or file can be added under them until it commits
export async function deliverableImpact(ex: Executor, input: Input, lock = false) {
    const { projectId, milestoneId, deliverableId } = input;

    const deliverableQuery = ex.select({ id: milestoneDeliverables.id, title: milestoneDeliverables.title })
        .from(milestoneDeliverables)
        .where(and(
            eq(milestoneDeliverables.projectId, projectId),
            eq(milestoneDeliverables.milestoneId, milestoneId),
            eq(milestoneDeliverables.id, deliverableId),
        ));
    const [deliverable] = await (lock ? deliverableQuery.for("update") : deliverableQuery);
    if (!deliverable)
        return { ok: false as const, res: "deliverable_not_found" as const };

    const tasksQuery = ex.select({ taskNo: tasks.taskNo, title: tasks.title })
        .from(tasks)
        .where(and(
            eq(tasks.projectId, projectId),
            eq(tasks.milestoneId, milestoneId),
            eq(tasks.deliverableId, deliverableId),
        ));
    const taskRows = await (lock ? tasksQuery.for("update") : tasksQuery);

    // files of the deliverable, plus files of its tasks
    const fileRows = await ex.select({ id: files.id, name: files.name, driveFileId: files.driveFileId })
        .from(files)
        .where(and(
            eq(files.projectId, projectId),
            or(
                and(eq(files.milestoneId, milestoneId), eq(files.deliverableId, deliverableId)),
                taskRows.length > 0 ? inArray(files.taskNo, taskRows.map((t) => t.taskNo)) : undefined,
            ),
        ));

    const impact: DeliverableImpact = { deliverable, tasks: taskRows, files: fileRows };
    return { ok: true as const, res: impact };
}
