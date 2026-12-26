"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { addMilestone } from "@/db/tools/sow/milestones/addMilestone";
import type { sowMilestones } from "@/db/schema";

const zAddMilestone = z.object({
    projectId: z.uuid(),
    title: z.string().trim().min(1, "Title is required"),
    // can be left for later while drafting; markSowReady requires it
    description: z.string().trim().default(""),
});

type AddMilestoneInput = z.input<typeof zAddMilestone>;
type FieldErrors = Partial<Record<keyof AddMilestoneInput, string[]>>;

export type AddMilestoneResult =
    | { ok: true; res: typeof sowMilestones.$inferSelect }
    | { ok: false; res: "unauthorized" | "sow_not_found" | "sow_not_draft" | FieldErrors };

export async function addMilestoneAction(input: AddMilestoneInput): Promise<AddMilestoneResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zAddMilestone.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }

    if (!(await authorize("project:sow", parsed.data.projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    const added = await addMilestone(parsed.data);
    if (!added.ok) {
        return { ok: false, res: added.res };
    }

    // listProjectMilestones is cached under this tag
    updateTag(`project:${parsed.data.projectId}:milestones`);

    return { ok: true, res: added.res };
}
