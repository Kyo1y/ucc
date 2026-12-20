import { db } from "@/db";
import { sow, sowMilestones } from "../../../schema";
import { eq, max } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";

type AddMilestoneInput = Pick<
    typeof sowMilestones.$inferInsert,
    "projectId" | "title" | "description"
>;

export async function addMilestone(input: AddMilestoneInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready while we add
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

        // new milestones go at the end
        const [{ last }] = await tx.select({ last: max(sowMilestones.position) })
            .from(sowMilestones)
            .where(eq(sowMilestones.projectId, input.projectId));

        const [milestone] = await tx.insert(sowMilestones)
            .values({ ...input, position: (last ?? -1) + 1 })
            .returning();
        return {
            ok: true as const,
            res: milestone
        };
    });
}
