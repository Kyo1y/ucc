import { db } from "@/db";
import { milestoneDeliverables, sow, sowMilestones } from "../../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";

type ReorderDeliverablesInput = Pick<typeof milestoneDeliverables.$inferSelect, "projectId" | "milestoneId">
    & { ids: string[] };  // every deliverable id of the milestone, in the new order

export async function reorderDeliverables(input: ReorderDeliverablesInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so deliverables can't be added or removed while we reorder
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

        const inMilestone = and(
            eq(milestoneDeliverables.projectId, input.projectId),
            eq(milestoneDeliverables.milestoneId, input.milestoneId),
        );

        // the new order must list exactly the milestone's current deliverables
        const current = await tx.select({ id: milestoneDeliverables.id })
            .from(milestoneDeliverables)
            .where(inMilestone);
        const currentIds = new Set(current.map((d) => d.id));
        const requestedIds = new Set(input.ids);
        if (
            requestedIds.size !== input.ids.length ||
            requestedIds.size !== currentIds.size ||
            input.ids.some((id) => !currentIds.has(id))
        )
            return {
                ok: false as const,
                res: "deliverables_changed" as const
            };

        for (const [position, id] of input.ids.entries())
            await tx.update(milestoneDeliverables)
                .set({ position })
                .where(and(inMilestone, eq(milestoneDeliverables.id, id)));

        const reordered = await tx.select()
            .from(milestoneDeliverables)
            .where(inMilestone)
            .orderBy(milestoneDeliverables.position);
        return {
            ok: true as const,
            res: reordered
        };
    });
}
