"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { removeDeliverable } from "@/db/tools/sow/deliverables/removeDeliverable";
import { trashFile } from "@/db/tools/drive/trashFile";
import type { milestoneDeliverables } from "@/db/schema";

const zRemoveDeliverable = z.object({
    projectId: z.uuid(),
    milestoneId: z.uuid(),
    id: z.uuid(),
    // from previewRemoveDeliverableAction; needed once tasks or files are under the deliverable
    token: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

type RemoveDeliverableInput = z.input<typeof zRemoveDeliverable>;
type FieldErrors = Partial<Record<keyof RemoveDeliverableInput, string[]>>;

export type RemoveDeliverableResult =
    | { ok: true; res: typeof milestoneDeliverables.$inferSelect }
    | {
        ok: false;
        res:
            | "unauthorized"
            | "sow_not_found"
            | "sow_not_draft"
            | "deliverable_not_found"
            // tasks or files are under it: preview first, then send the token
            | "confirm_required"
            // the token is from a preview that no longer matches
            | "impact_changed"
            | FieldErrors;
      };

export async function removeDeliverableAction(input: RemoveDeliverableInput): Promise<RemoveDeliverableResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zRemoveDeliverable.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId } = parsed.data;

    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    // deletes the deliverable; the database cascades to its tasks and files
    const removed = await removeDeliverable(parsed.data);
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
                console.error("Trashing a removed deliverable's file failed", r);
            }
        }
    }

    // everything the cascade touched
    updateTag(`project:${projectId}:deliverables`);
    updateTag(`project:${projectId}:tasks`);
    updateTag(`project:${projectId}:files`);

    return { ok: true, res: removed.res.deliverable };
}
