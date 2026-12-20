import { db } from "@/db";
import { milestoneDeliverables, sow, sowMilestones } from "../../../schema";
import { and, DrizzleQueryError, eq, max } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";
import postgres from "postgres";

type AddDeliverableInput = Pick<
    typeof milestoneDeliverables.$inferInsert,
    "projectId" | "milestoneId" | "title" | "description" | "startDate" | "endDate"
>;

export async function addDeliverable(input: AddDeliverableInput): Promise<WriteRes> {
    try {
        return await db.transaction(async (tx) => {
            // lock the SOW so it can't be marked ready, and two adds can't pick the same position;
            // removeMilestone locks it too, so the milestone can't disappear under us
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

            const [milestone] = await tx.select({ id: sowMilestones.id })
                .from(sowMilestones)
                .where(and(eq(sowMilestones.projectId, input.projectId), eq(sowMilestones.id, input.milestoneId)));
            if (!milestone)
                return {
                    ok: false as const,
                    res: "milestone_not_found" as const
                };

            // new deliverables go at the end of their milestone
            const [{ last }] = await tx.select({ last: max(milestoneDeliverables.position) })
                .from(milestoneDeliverables)
                .where(and(
                    eq(milestoneDeliverables.projectId, input.projectId),
                    eq(milestoneDeliverables.milestoneId, input.milestoneId),
                ));

            const [deliverable] = await tx.insert(milestoneDeliverables)
                .values({ ...input, position: (last ?? -1) + 1 })
                .returning();
            return {
                ok: true as const,
                res: deliverable
            };
        });
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if the end date comes before the start date
        if (pg?.code === "23514" && pg.constraint_name === "valid_timeframe")
            return {
                ok: false as const,
                res: "invalid_timeframe" as const
            };

        // unexpected
        throw e;
    }
}
