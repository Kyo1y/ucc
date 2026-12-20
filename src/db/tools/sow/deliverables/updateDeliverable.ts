import { db } from "@/db";
import { milestoneDeliverables, sow } from "../../../schema";
import { and, DrizzleQueryError, eq } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";
import postgres from "postgres";

type UpdateDeliverableInput = Pick<typeof milestoneDeliverables.$inferSelect, "projectId" | "milestoneId" | "id">
    & Partial<Pick<typeof milestoneDeliverables.$inferInsert, "title" | "description" | "startDate" | "endDate">>;

export async function updateDeliverable(input: UpdateDeliverableInput): Promise<WriteRes> {
    const { projectId, milestoneId, id, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    try {
        return await db.transaction(async (tx) => {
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

            const [deliverable] = await tx.update(milestoneDeliverables)
                .set(fields)
                .where(and(
                    eq(milestoneDeliverables.projectId, projectId),
                    eq(milestoneDeliverables.milestoneId, milestoneId),
                    eq(milestoneDeliverables.id, id),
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
    } catch (e) {
        const pg = e instanceof DrizzleQueryError && e.cause instanceof postgres.PostgresError ? e.cause : null;
        // if the end date comes before the start date, including when only one of them changes
        if (pg?.code === "23514" && pg.constraint_name === "valid_timeframe")
            return {
                ok: false as const,
                res: "invalid_timeframe" as const
            };

        // unexpected
        throw e;
    }
}
