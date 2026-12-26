import { db } from "@/db";
import { sow, sowMilestones } from "../../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";

type UpdateMilestoneInput = Pick<typeof sowMilestones.$inferSelect, "projectId" | "id">
    & Partial<Pick<typeof sowMilestones.$inferInsert, "title" | "description">>;

export async function updateMilestone(input: UpdateMilestoneInput): Promise<WriteRes> {
    const { projectId, id, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready while we edit
        const [existing] = await tx.select({ status: sow.status })
            .from(sow)
            .where(eq(sow.projectId, projectId))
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

        const [milestone] = await tx.update(sowMilestones)
            .set(fields)
            .where(and(eq(sowMilestones.projectId, projectId), eq(sowMilestones.id, id)))
            .returning();
        // if the milestone doesn't exist in this SOW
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
