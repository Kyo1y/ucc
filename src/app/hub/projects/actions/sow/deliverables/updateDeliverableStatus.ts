"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateDeliverableStatus } from "@/db/tools/sow/deliverables/updateDeliverableStatus";
import type { milestoneDeliverables } from "@/db/schema";

const zUpdateDeliverableStatus = z.object({
    projectId: z.uuid(),
    milestoneId: z.uuid(),
    id: z.uuid(),
    completed: z.boolean(),
});

type UpdateDeliverableStatusInput = z.input<typeof zUpdateDeliverableStatus>;
type FieldErrors = Partial<Record<keyof UpdateDeliverableStatusInput, string[]>>;

export type UpdateDeliverableStatusResult =
    | { ok: true; res: typeof milestoneDeliverables.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_ready"
            | "project_not_ongoing"
            | "deliverable_not_found"
            | FieldErrors;
      };

export async function updateDeliverableStatusAction(input: UpdateDeliverableStatusInput): Promise<UpdateDeliverableStatusResult> {
    const parsed = zUpdateDeliverableStatus.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:deliverable-status", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateDeliverableStatus(parsed.data);
    if (!updated.ok) {
        return { ok: false, res: updated.res };
    }

    updateTag(`project:${parsed.data.projectId}:deliverables`);

    return { ok: true, res: updated.res };
}
