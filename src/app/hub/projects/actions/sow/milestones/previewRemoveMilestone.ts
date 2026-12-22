"use server";

import { z } from "zod";
import { db } from "@/db";
import { authorize } from "@/lib/auth";
import { milestoneImpact, type MilestoneImpact } from "@/db/tools/sow/milestones/milestoneImpact";
import { impactToken, needsConfirm } from "@/db/tools/removal";

const zPreviewRemoveMilestone = z.object({
    projectId: z.uuid(),
    id: z.uuid(),
});

type PreviewRemoveMilestoneInput = z.input<typeof zPreviewRemoveMilestone>;
type FieldErrors = Partial<Record<keyof PreviewRemoveMilestoneInput, string[]>>;

// what removing the milestone would delete, read fresh (no cache: it has to be
// current). confirm: tasks or files are under it, so the remove needs the token
export type MilestoneRemovalPreview = Omit<MilestoneImpact, "files"> & {
    files: { id: string; name: string }[];
    confirm: boolean;
    token: string;
};

export type PreviewRemoveMilestoneResult =
    | { ok: true; res: MilestoneRemovalPreview }
    | { ok: false; res: "unauthorized" | "milestone_not_found" | FieldErrors };

export async function previewRemoveMilestoneAction(input: PreviewRemoveMilestoneInput): Promise<PreviewRemoveMilestoneResult> {
    // anyone can call a server action with anything, so check the shape first
    const parsed = zPreviewRemoveMilestone.safeParse(input);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors };
    }
    const { projectId, id } = parsed.data;

    // the people who can remove it; the list names tasks and files, so not everyone
    if (!(await authorize("project:sow", projectId))) {
        return { ok: false, res: "unauthorized" };
    }

    // a plain read, no transaction or locks: removeMilestone checks again under its locks
    const impact = await milestoneImpact(db, { projectId, milestoneId: id });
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
