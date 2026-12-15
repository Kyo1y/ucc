import { db } from "@/db";
import { files, sow, sowMilestones, tasks } from "../../schema";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type RemoveMilestoneInput = Pick<typeof sowMilestones.$inferSelect, "projectId" | "id">;

// res.driveFileIds lists the Drive files whose rows the delete removed; the caller trashes them after commit
export async function removeMilestone(input: RemoveMilestoneInput): Promise<WriteRes> {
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

        // lock the milestone and its tasks: a file or task insert that points at them
        // waits until we commit, so no row is added after we collect the Drive ids
        const [milestoneRow] = await tx.select({ id: sowMilestones.id })
            .from(sowMilestones)
            .where(and(eq(sowMilestones.projectId, input.projectId), eq(sowMilestones.id, input.id)))
            .for("update");
        if (!milestoneRow)
            return {
                ok: false as const,
                res: "milestone_not_found" as const
            };
        const milestoneTasks = await tx.select({ taskNo: tasks.taskNo })
            .from(tasks)
            .where(and(eq(tasks.projectId, input.projectId), eq(tasks.milestoneId, input.id)))
            .for("update");

        // files of the milestone and its deliverables (both carry milestone_id), plus files of its tasks;
        // pasted links have no Drive file
        const doomed = await tx.select({ driveFileId: files.driveFileId })
            .from(files)
            .where(and(
                eq(files.projectId, input.projectId),
                isNotNull(files.driveFileId),
                or(
                    eq(files.milestoneId, input.id),
                    milestoneTasks.length > 0
                        ? inArray(files.taskNo, milestoneTasks.map((t) => t.taskNo))
                        : undefined,
                ),
            ));

        // cascades to the milestone's deliverables, tasks and files
        const [milestone] = await tx.delete(sowMilestones)
            .where(and(eq(sowMilestones.projectId, input.projectId), eq(sowMilestones.id, input.id)))
            .returning();
        return {
            ok: true as const,
            res: {
                milestone,
                driveFileIds: doomed.map((f) => f.driveFileId as string),
            }
        };
    });
}
