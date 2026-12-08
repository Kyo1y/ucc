import { db } from "@/db";
import { projectSow, sowDeliverables } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type UpdateDeliverableInput = Pick<typeof sowDeliverables.$inferSelect, "projectId" | "deliverableNo">
    & Partial<Pick<typeof sowDeliverables.$inferInsert, "title" | "description" | "deadline">>;

export async function updateDeliverable(input: UpdateDeliverableInput): Promise<WriteRes> {
    const { projectId, deliverableNo, ...fields } = input;
    // drizzle throws on an empty set()
    if (Object.values(fields).every((v) => v === undefined))
        return {
            ok: false as const,
            res: "nothing_to_update" as const
        };

    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready while we edit
        const [sow] = await tx.select({ status: projectSow.status })
            .from(projectSow)
            .where(eq(projectSow.projectId, projectId))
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

        const [deliverable] = await tx.update(sowDeliverables)
            .set(fields)
            .where(and(
                eq(sowDeliverables.projectId, projectId),
                eq(sowDeliverables.deliverableNo, deliverableNo),
            ))
            .returning();
        // if deliverable doesn't exist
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
