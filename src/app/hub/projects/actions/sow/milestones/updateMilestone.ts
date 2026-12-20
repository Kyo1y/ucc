"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { updateMilestone } from "@/db/tools/sow/milestones/updateMilestone";
import type { sowMilestones } from "@/db/schema";

// title and description are optional: send only what changed. The
// description can be blank while drafting; markSowReady requires it
const zUpdateMilestone = z.object({
    projectId: z.uuid(),
    id: z.uuid(),
    title: z.string().trim().min(1, "Title is required").optional(),
    description: z.string().trim().optional(),
});

type UpdateMilestoneInput = z.input<typeof zUpdateMilestone>;
type FieldErrors = Partial<Record<keyof UpdateMilestoneInput, string[]>>;

export type UpdateMilestoneResult =
    | { ok: true; res: typeof sowMilestones.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "milestone_not_found"
            | "nothing_to_update"
            | FieldErrors;
      };

export async function updateMilestoneAction(input: UpdateMilestoneInput): Promise<UpdateMilestoneResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zUpdateMilestone.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const updated = await updateMilestone(parsed.data);
    if (!updated.ok) {
        return { ok: false, res: updated.res };
    }

    // listProjectMilestones is cached under this tag
    updateTag(`project:${parsed.data.projectId}:milestones`);

    return { ok: true, res: updated.res };
}
