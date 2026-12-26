import { db } from "@/db";
import { milestoneDeliverables, projects, sow } from "../../../schema";
import { and, eq, sql } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";

type UpdateDeliverableStatusInput = Pick<
    typeof milestoneDeliverables.$inferSelect,
    "projectId" | "milestoneId" | "id"
> & { completed: boolean };

// progress tracking: only on a ready SOW of an ongoing project
export async function updateDeliverableStatus(input: UpdateDeliverableStatusInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // share locks: reopenSow and updateProject wait until we're done, other status updates don't;
        // SOW before project, the same order reopenSow and updateProject use
        const [existing] = await tx.select({ status: sow.status })
            .from(sow)
            .where(eq(sow.projectId, input.projectId))
            .for("share");
        if (!existing)
            return {
                ok: false as const,
                res: "sow_not_found" as const
            };
        if (existing.status !== "ready")
            return {
                ok: false as const,
                res: "sow_not_ready" as const
            };

        const [project] = await tx.select({ status: projects.status })
            .from(projects)
            .where(eq(projects.id, input.projectId))
            .for("share");
        if (project?.status !== "ongoing")
            return {
                ok: false as const,
                res: "project_not_ongoing" as const
            };

        const [deliverable] = await tx.update(milestoneDeliverables)
            .set({
                // coalesce keeps the original date if it's already completed
                completedAt: input.completed
                    ? sql`coalesce(${milestoneDeliverables.completedAt}, now())`
                    : null,
            })
            .where(and(
                eq(milestoneDeliverables.projectId, input.projectId),
                eq(milestoneDeliverables.milestoneId, input.milestoneId),
                eq(milestoneDeliverables.id, input.id),
            ))
            .returning();
        // if the deliverable doesn't exist in this milestone
        if (!deliverable)
            return {
                ok: false as const,
                res: "deliverable_not_found" as const
            };
        return {
            ok: true as const,
            res: deliverable
        };
    });
}
