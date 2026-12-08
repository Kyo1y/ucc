import { db } from "@/db";
import { projectSow, sowDeliverables } from "../../schema";
import { eq, max } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type AddDeliverableInput = Pick<
    typeof sowDeliverables.$inferInsert,
    "projectId" | "title" | "description" | "deadline"
>;

export async function addDeliverable(input: AddDeliverableInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready, and two adds can't pick the same number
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

        // deliverableNo is the stable number tasks point at; position is display order
        const [{ lastNo, lastPosition }] = await tx.select({
                lastNo: max(sowDeliverables.deliverableNo),
                lastPosition: max(sowDeliverables.position),
            })
            .from(sowDeliverables)
            .where(eq(sowDeliverables.projectId, input.projectId));

        const [deliverable] = await tx.insert(sowDeliverables)
            .values({
                ...input,
                deliverableNo: (lastNo ?? 0) + 1,
                position: (lastPosition ?? -1) + 1,
            })
            .returning();
        return {
            ok: true as const,
            res: deliverable
        };
    });
}
