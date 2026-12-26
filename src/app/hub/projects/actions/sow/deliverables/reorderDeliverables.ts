"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { reorderDeliverables } from "@/db/tools/sow/deliverables/reorderDeliverables";
import type { milestoneDeliverables } from "@/db/schema";

const zReorderDeliverables = z.object({
    projectId: z.uuid(),
    milestoneId: z.uuid(),
    // every deliverable id of the milestone, in the new order
    ids: z.array(z.uuid()),
});

type ReorderDeliverablesInput = z.input<typeof zReorderDeliverables>;
type FieldErrors = Partial<Record<keyof ReorderDeliverablesInput, string[]>>;

export type ReorderDeliverablesResult =
    | { ok: true; res: (typeof milestoneDeliverables.$inferSelect)[] }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "milestone_not_found"
            | "deliverables_changed"
            | FieldErrors;
      };

export async function reorderDeliverablesAction(input: ReorderDeliverablesInput): Promise<ReorderDeliverablesResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zReorderDeliverables.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const reordered = await reorderDeliverables(parsed.data);
    if (!reordered.ok) {
        return { ok: false, res: reordered.res };
    }

    // listProjectDeliverables is cached under this tag
    updateTag(`project:${parsed.data.projectId}:deliverables`);

    return { ok: true, res: reordered.res };
}
