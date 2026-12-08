import { db } from "@/db";
import { sowDeliverables } from "../../schema";
import { and, eq, sql } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type UpdateDeliverableStatusInput = Pick<
    typeof sowDeliverables.$inferSelect,
    "projectId" | "deliverableNo" | "status"
>;

// progress tracking, so it works whether the SOW is a draft, ready or signed
export async function updateDeliverableStatus(input: UpdateDeliverableStatusInput): Promise<WriteRes> {
    const [deliverable] = await db.update(sowDeliverables)
        .set({
            status: input.status,
            // completedAt is set exactly when completed; coalesce keeps the original date if already completed
            completedAt: input.status === "completed"
                ? sql`coalesce(${sowDeliverables.completedAt}, now())`
                : null,
        })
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
}
