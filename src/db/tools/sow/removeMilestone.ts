import { db } from "@/db";
import { projectSow, sowMilestones } from "../../schema";
import { eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type RemoveMilestoneInput = Pick<typeof sowMilestones.$inferSelect, "id">;

export async function removeMilestone(input: RemoveMilestoneInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        const [existing] = await tx.select({ projectId: sowMilestones.projectId })
            .from(sowMilestones)
            .where(eq(sowMilestones.id, input.id));
        if (!existing)
            return {
                ok: false as const,
                res: "milestone_not_found" as const
            };

        // lock the SOW so it can't be marked ready while we remove
        const [sow] = await tx.select({ status: projectSow.status })
            .from(projectSow)
            .where(eq(projectSow.projectId, existing.projectId))
            .for("update");
        if (sow.status !== "draft")
            return {
                ok: false as const,
                res: "sow_not_draft" as const
            };

        const [milestone] = await tx.delete(sowMilestones)
            .where(eq(sowMilestones.id, input.id))
            .returning();
        // if the milestone was deleted while we waited for the lock
        if (!milestone)
            return {
                ok: false as const,
                res: "milestone_not_found" as const
            };
        return {
            ok: true as const,
            res: milestone
        };
    });
}
