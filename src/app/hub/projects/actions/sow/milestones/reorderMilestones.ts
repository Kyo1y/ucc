"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { reorderMilestones } from "@/db/tools/sow/milestones/reorderMilestones";
import type { sowMilestones } from "@/db/schema";

const zReorderMilestones = z.object({
    projectId: z.uuid(),
    // every milestone id of the SOW, in the new order
    ids: z.array(z.uuid()),
});

type ReorderMilestonesInput = z.input<typeof zReorderMilestones>;
type FieldErrors = Partial<Record<keyof ReorderMilestonesInput, string[]>>;

export type ReorderMilestonesResult =
    | { ok: true; res: (typeof sowMilestones.$inferSelect)[] }
    | {
        ok: false;
        res: "unauthorized" | "sow_not_found" | "sow_not_draft" | "milestones_changed" | FieldErrors;
      };

export async function reorderMilestonesAction(input: ReorderMilestonesInput): Promise<ReorderMilestonesResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zReorderMilestones.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const reordered = await reorderMilestones(parsed.data);
    if (!reordered.ok) {
        return { ok: false, res: reordered.res };
    }

    // listProjectMilestones is cached under this tag
    updateTag(`project:${parsed.data.projectId}:milestones`);

    return { ok: true, res: reordered.res };
}
