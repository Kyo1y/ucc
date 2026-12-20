"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { removeMilestone } from "@/db/tools/sow/milestones/removeMilestone";
import { trashFile } from "@/db/tools/drive/trashFile";
import type { sowMilestones } from "@/db/schema";

const zRemoveMilestone = z.object({
    projectId: z.uuid(),
    id: z.uuid(),
    // from previewRemoveMilestoneAction; needed once tasks or files are under the milestone
    token: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

type RemoveMilestoneInput = z.input<typeof zRemoveMilestone>;
type FieldErrors = Partial<Record<keyof RemoveMilestoneInput, string[]>>;

export type RemoveMilestoneResult =
    | { ok: true; res: typeof sowMilestones.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "milestone_not_found"
            // tasks or files are under it: preview first, then send the token
            | "confirm_required"
            // the token is from a preview that no longer matches
            | "impact_changed"
            | FieldErrors;
      };

export async function removeMilestoneAction(input: RemoveMilestoneInput): Promise<RemoveMilestoneResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zRemoveMilestone.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId } = parsed.data;

    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    // deletes the milestone; the database cascades to its deliverables, tasks and files
    const removed = await removeMilestone(parsed.data);
    if (!removed.ok) {
        return { ok: false, res: removed.res };
    }

    // the rows are gone, so now trash their Drive files; a failed trash leaves an
    // orphan file in Drive but must not undo or fail the delete that already happened
    if (removed.res.driveFileIds.length > 0) {
        const results = await Promise.allSettled(
            (removed.res.driveFileIds as string[]).map((fileId) =>
                trashFile({ action: "trash", issuedAt: Date.now(), fileId }),
            ),
        );
        for (const r of results) {
            if (r.status === "rejected" || !r.value.ok) {
                console.error("Trashing a removed milestone's file failed", r);
            }
        }
    }
    
    // everything the cascade touched
    updateTag(`project:${projectId}:milestones`);
    updateTag(`project:${projectId}:deliverables`);
    updateTag(`project:${projectId}:tasks`);
    updateTag(`project:${projectId}:files`);

    return { ok: true, res: removed.res.milestone };
}
