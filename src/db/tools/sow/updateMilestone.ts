import { db } from "@/db";
import { projectSow, sowMilestones } from "../../schema";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type UpdateMilestoneInput = Pick<typeof sowMilestones.$inferSelect, "id">
    & Partial<Pick<
        typeof sowMilestones.$inferInsert,
        "milestone" | "description" | "targetStart" | "targetEnd"
    >>;

export async function updateMilestone(input: UpdateMilestoneInput): Promise<WriteRes> {
    const { id, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    try {
        return await db.transaction(async (tx) => {
            const [existing] = await tx.select({ projectId: sowMilestones.projectId })
                .from(sowMilestones)
                .where(eq(sowMilestones.id, id));
            if (!existing)
                return {
                    ok: false as const,
                    res: "milestone_not_found" as const
                };

            // lock the SOW so it can't be marked ready while we edit
            const [sow] = await tx.select({ status: projectSow.status })
                .from(projectSow)
                .where(eq(projectSow.projectId, existing.projectId))
                .for("update");
            if (sow.status !== "draft")
                return {
                    ok: false as const,
                    res: "sow_not_draft" as const
                };

            const [milestone] = await tx.update(sowMilestones)
                .set(fields)
                .where(eq(sowMilestones.id, id))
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
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if end date is set without a start, or comes before it
        if (pg?.code === "23514" && pg.constraint_name === "sow_milestones_target_range")
            return {
                ok: false as const,
                res: "invalid_target_range" as const
            };

        // unexpected
        throw e;
    }
}
