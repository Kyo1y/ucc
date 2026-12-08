import { db } from "@/db";
import { projectSow, sowMilestones } from "../../schema";
import { DrizzleQueryError, eq, max } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";
import postgres from "postgres";

type AddMilestoneInput = Pick<
    typeof sowMilestones.$inferInsert,
    "projectId" | "milestone" | "description" | "targetStart" | "targetEnd"
>;

export async function addMilestone(input: AddMilestoneInput): Promise<WriteRes> {
    try {
        return await db.transaction(async (tx) => {
            // lock the SOW so it can't be marked ready while we add
            const [sow] = await tx.select({ status: projectSow.status })
                .from(projectSow)
                .where(eq(projectSow.projectId, input.projectId))
                .for("update");
            if (!sow)
                return {
                    ok: false as const,
                    res: "sow_not_found" as const
                };
            if (sow.status !== "draft")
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
