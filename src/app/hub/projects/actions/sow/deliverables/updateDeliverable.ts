"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateDeliverable } from "@/db/tools/sow/deliverables/updateDeliverable";
import type { milestoneDeliverables } from "@/db/schema";

// "2026-01-15", as a date input gives it; stored as midnight UTC that day
const zDate = (message: string) => z.iso.date(message).transform((s) => new Date(s));

// every field except the ids is optional: send only what changed. The
// description can be blank while drafting; markSowReady requires it
const zUpdateDeliverable = z.object({
    projectId: z.uuid(),
    milestoneId: z.uuid(),
    id: z.uuid(),
    title: z.string().trim().min(1, "Title is required").optional(),
    description: z.string().trim().optional(),
    startDate: zDate("Start date is required").optional(),
    endDate: zDate("End date is required").optional(),
});

type UpdateDeliverableInput = z.input<typeof zUpdateDeliverable>;
type FieldErrors = Partial<Record<keyof UpdateDeliverableInput, string[]>>;

export type UpdateDeliverableResult =
    | { ok: true; res: typeof milestoneDeliverables.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "deliverable_not_found"
            | "invalid_timeframe"
            | "nothing_to_update"
            | FieldErrors;
      };

export async function updateDeliverableAction(input: UpdateDeliverableInput): Promise<UpdateDeliverableResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zUpdateDeliverable.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateDeliverable(parsed.data);
    if (!updated.ok) {
        return { ok: false, res: updated.res };
    }

    // listProjectDeliverables is cached under this tag
    updateTag(`project:${parsed.data.projectId}:deliverables`);

    return { ok: true, res: updated.res };
}
