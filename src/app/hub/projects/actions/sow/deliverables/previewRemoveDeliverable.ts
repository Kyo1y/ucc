"use server";

import { z } from "zod";
import { db } from "@/db";
import { authorize } from "@/lib/auth";
import { deliverableImpact, type DeliverableImpact } from "@/db/tools/sow/deliverables/deliverableImpact";
import { impactToken, needsConfirm } from "@/db/tools/sow/milestones/milestoneImpact";

const zPreviewRemoveDeliverable = z.object({
    projectId: z.uuid(),
    milestoneId: z.uuid(),
    id: z.uuid(),
});

type PreviewRemoveDeliverableInput = z.input<typeof zPreviewRemoveDeliverable>;
type FieldErrors = Partial<Record<keyof PreviewRemoveDeliverableInput, string[]>>;

// what removing the deliverable would delete, read fresh (no cache: it has to be
// current). confirm: tasks or files are under it, so the remove needs the token
export type DeliverableRemovalPreview = Omit<DeliverableImpact, "files"> & {
    files: { id: string; name: string }[];
    confirm: boolean;
    token: string;
};

export type PreviewRemoveDeliverableResult =
    | { ok: true; res: DeliverableRemovalPreview }
    | { ok: false; res: "unauthorized" | "deliverable_not_found" | FieldErrors };

export async function previewRemoveDeliverableAction(input: PreviewRemoveDeliverableInput): Promise<PreviewRemoveDeliverableResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zPreviewRemoveDeliverable.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, milestoneId, id } = parsed.data;

    // the people who can remove it; the list names tasks and files, so not everyone
    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    // a plain read, no transaction or locks: removeDeliverable checks again under its locks
    const impact = await deliverableImpact(db, { projectId, milestoneId, deliverableId: id });
    if (!impact.ok) {
        return { ok: false, res: impact.res };
    }

    return {
        ok: true,
        res: {
            ...impact.res,
            // the browser needs names, not Drive ids
            files: impact.res.files.map(({ id, name }) => ({ id, name })),
            confirm: needsConfirm(impact.res),
            token: impactToken(impact.res),
        },
    };
}
