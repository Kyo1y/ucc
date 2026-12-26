import { db } from "@/db";
import { sow, sowMilestones } from "../../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";

type ReorderMilestonesInput = Pick<typeof sowMilestones.$inferSelect, "projectId">
    & { ids: string[] };  // every milestone id of the SOW, in the new order

export async function reorderMilestones(input: ReorderMilestonesInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so milestones can't be added or removed while we reorder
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

        // the new order must list exactly the SOW's current milestones
        const current = await tx.select({ id: sowMilestones.id })
            .from(sowMilestones)
            .where(eq(sowMilestones.projectId, input.projectId));
        const currentIds = new Set(current.map((m) => m.id));
        const requestedIds = new Set(input.ids);
        if (
            requestedIds.size !== input.ids.length ||
            requestedIds.size !== currentIds.size ||
            input.ids.some((id) => !currentIds.has(id))
        )
            return {
                ok: false as const,
                res: "milestones_changed" as const
            };

        for (const [position, id] of input.ids.entries())
            await tx.update(sowMilestones)
                .set({ position })
                .where(and(eq(sowMilestones.projectId, input.projectId), eq(sowMilestones.id, id)));

        const reordered = await tx.select()
            .from(sowMilestones)
            .where(eq(sowMilestones.projectId, input.projectId))
            .orderBy(sowMilestones.position);
        return {
            ok: true as const,
            res: reordered
        };
    });
}
