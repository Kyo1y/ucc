import { db } from "@/db";
import { sow, sowMilestones } from "../../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";
import { milestoneImpact } from "./milestoneImpact";
import { impactToken, needsConfirm } from "../../removal";

// token: from the preview (previewRemoveMilestoneAction); required once tasks or
// files are under the milestone, and it must still match what would be deleted
type RemoveMilestoneInput = Pick<typeof sowMilestones.$inferSelect, "projectId" | "id"> & { token?: string };

// res.driveFileIds lists the Drive files whose rows the delete removed; the caller trashes them after commit
export async function removeMilestone(input: RemoveMilestoneInput): Promise<WriteRes> {
    return db.transaction(async (tx) => {
        // lock the SOW so it can't be marked ready while we remove
        const [existing] = await tx.select({ status: sow.status })
            .from(sow)
            .where(eq(sow.projectId, input.projectId))
            .for("update");
        if (!existing)
            return {
                ok: false as const,
                res: "sow_not_found" as const
            };
        if (existing.status !== "draft")
            return {
                ok: false as const,
                res: "sow_not_draft" as const
            };

        // everything the delete will take, with the milestone and its tasks locked:
        // a task or file insert that points at them waits until we commit, so
        // nothing is added between this check and the delete
        const impact = await milestoneImpact(tx, { projectId: input.projectId, milestoneId: input.id }, true);
        if (!impact.ok)
            return {
                ok: false as const,
                res: impact.res
            };

        // work under it (tasks, files): only with a preview of exactly these rows
        if (needsConfirm(impact.res)) {
            if (!input.token)
                return {
                    ok: false as const,
                    res: "confirm_required" as const
                };
            // something was added or removed since the preview
            if (input.token !== impactToken(impact.res))
                return {
                    ok: false as const,
                    res: "impact_changed" as const
                };
        }

        // cascades to the milestone's deliverables, tasks and files
        const [milestone] = await tx.delete(sowMilestones)
            .where(and(eq(sowMilestones.projectId, input.projectId), eq(sowMilestones.id, input.id)))
            .returning();
        return {
            ok: true as const,
            res: {
                milestone,
                // pasted links have no Drive file
                driveFileIds: impact.res.files.flatMap((f) => f.driveFileId ? [f.driveFileId] : []),
            }
        };
    });
}
