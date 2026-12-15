import { db } from "@/db";
import { files, milestoneDeliverables, sow, tasks } from "../../schema";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type RemoveDeliverableInput = Pick<typeof milestoneDeliverables.$inferSelect, "projectId" | "milestoneId" | "id">;

// res.driveFileIds lists the Drive files whose rows the delete removed; the caller trashes them after commit
export async function removeDeliverable(input: RemoveDeliverableInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready while we remove
        const [existing] = await tx.select({ status: sow.status })
            .from(sow)
            .where(eq(sow.projectId, input.projectId))
            .for("update");
        if (!existing)
            return {
                ok: false as const,
                res: "sow_not_found" as const
            };
        if (existing.status !== "draft")
            return {
                ok: false as const,
                res: "sow_not_draft" as const
            };

        const deliverableKey = and(
            eq(milestoneDeliverables.projectId, input.projectId),
            eq(milestoneDeliverables.milestoneId, input.milestoneId),
            eq(milestoneDeliverables.id, input.id),
        );

        // lock the deliverable and its tasks: a file or task insert that points at them
        // waits until we commit, so no row is added after we collect the Drive ids
        const [deliverableRow] = await tx.select({ id: milestoneDeliverables.id })
            .from(milestoneDeliverables)
            .where(deliverableKey)
            .for("update");
        if (!deliverableRow)
            return {
                ok: false as const,
                res: "deliverable_not_found" as const
            };
        const deliverableTasks = await tx.select({ taskNo: tasks.taskNo })
            .from(tasks)
            .where(and(
                eq(tasks.projectId, input.projectId),
                eq(tasks.milestoneId, input.milestoneId),
                eq(tasks.deliverableId, input.id),
            ))
            .for("update");

        // files of the deliverable, plus files of its tasks; pasted links have no Drive file
        const doomed = await tx.select({ driveFileId: files.driveFileId })
            .from(files)
            .where(and(
                eq(files.projectId, input.projectId),
                isNotNull(files.driveFileId),
                or(
                    and(eq(files.milestoneId, input.milestoneId), eq(files.deliverableId, input.id)),
                    deliverableTasks.length > 0
                        ? inArray(files.taskNo, deliverableTasks.map((t) => t.taskNo))
                        : undefined,
                ),
            ));

        // cascades to the deliverable's tasks and files
        const [deliverable] = await tx.delete(milestoneDeliverables)
            .where(deliverableKey)
            .returning();
        return {
            ok: true as const,
            res: {
                deliverable,
                driveFileIds: doomed.map((f) => f.driveFileId as string),
            }
        };
    });
}
