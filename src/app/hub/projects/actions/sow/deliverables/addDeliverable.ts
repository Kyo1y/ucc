"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { addDeliverable } from "@/db/tools/sow/deliverables/addDeliverable";
import type { milestoneDeliverables } from "@/db/schema";

// "2026-01-15", as a date input gives it; stored as midnight UTC that day
const zDate = (message: string) => z.iso.date(message).transform((s) => new Date(s));

const zAddDeliverable = z.object({
    projectId: z.uuid(),
    milestoneId: z.uuid(),
    title: z.string().trim().min(1, "Title is required"),
    // can be left for later while drafting; markSowReady requires it
    description: z.string().trim().default(""),
    startDate: zDate("Start date is required"),
    endDate: zDate("End date is required"),
});

type AddDeliverableInput = z.input<typeof zAddDeliverable>;
type FieldErrors = Partial<Record<keyof AddDeliverableInput, string[]>>;

export type AddDeliverableResult =
    | { ok: true; res: typeof milestoneDeliverables.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "milestone_not_found"
            | "invalid_timeframe"
            | FieldErrors;
      };

export async function addDeliverableAction(input: AddDeliverableInput): Promise<AddDeliverableResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zAddDeliverable.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const added = await addDeliverable(parsed.data);
    if (!added.ok) {
        return { ok: false, res: added.res };
    }

    // listProjectDeliverables is cached under this tag
    updateTag(`project:${parsed.data.projectId}:deliverables`);

    return { ok: true, res: added.res };
}
