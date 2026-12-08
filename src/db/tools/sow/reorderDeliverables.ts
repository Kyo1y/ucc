import { db } from "@/db";
import { projectSow, sowDeliverables } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type ReorderDeliverablesInput = Pick<typeof sowDeliverables.$inferSelect, "projectId">
    & { deliverableNos: number[] };  // every deliverableNo of the SOW, in the new order

export async function reorderDeliverables(input: ReorderDeliverablesInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so deliverables can't be added or removed while we reorder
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

        // the new order must list exactly the SOW's current deliverables
        const current = await tx.select({ deliverableNo: sowDeliverables.deliverableNo })
            .from(sowDeliverables)
            .where(eq(sowDeliverables.projectId, input.projectId));
        const currentNos = new Set(current.map((d) => d.deliverableNo));
        const requestedNos = new Set(input.deliverableNos);
        if (
            requestedNos.size !== input.deliverableNos.length ||
            requestedNos.size !== currentNos.size ||
            input.deliverableNos.some((no) => !currentNos.has(no))
        )
            return {
                ok: false as const,
                res: "deliverables_changed" as const
            };

        for (const [position, deliverableNo] of input.deliverableNos.entries())
            await tx.update(sowDeliverables)
                .set({ position })
                .where(and(
                    eq(sowDeliverables.projectId, input.projectId),
                    eq(sowDeliverables.deliverableNo, deliverableNo),
                ));

        const reordered = await tx.select()
            .from(sowDeliverables)
            .where(eq(sowDeliverables.projectId, input.projectId))
            .orderBy(sowDeliverables.position);
        return {
            ok: true as const,
            res: reordered
        };
    });
}
