import { db } from "@/db";
import { projectSow, sowDeliverables } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type RemoveDeliverableInput = Pick<typeof sowDeliverables.$inferSelect, "projectId" | "deliverableNo">;

export async function removeDeliverable(input: RemoveDeliverableInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready while we remove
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

        // also deletes the deliverable's tasks and files (cascade)
        const [deliverable] = await tx.delete(sowDeliverables)
            .where(and(
                eq(sowDeliverables.projectId, input.projectId),
                eq(sowDeliverables.deliverableNo, input.deliverableNo),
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
