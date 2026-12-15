import { db } from "@/db";
import { projects, sow } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type ReopenSowInput = Pick<typeof sow.$inferSelect, "projectId">;

export async function reopenSow(input: ReopenSowInput): Promise<WriteRes> {
    // one transaction so the SOW and the project change together
    return db.transaction(async (tx) => {
        // lock the SOW row first, the same order updateProject uses, so the two can't deadlock
        const [existing] = await tx.select({ status: sow.status })
            .from(sow)
            .where(eq(sow.projectId, input.projectId))
            .for("update");
        if (!existing)
            return {
                ok: false as const,
                res: "sow_not_found" as const
            };
        if (existing.status === "draft")
            return {
                ok: false as const,
                res: "sow_already_draft" as const
            };

        // back to draft; the signed file stays in files but is no longer the signed SOW
        const [reopened] = await tx.update(sow)
            .set({ status: "draft", signedFileId: null, signedAt: null })
            .where(eq(sow.projectId, input.projectId))
            .returning();

        // an ongoing project needs a ready, signed SOW, so it goes back to open;
        // closed and completed projects keep their status
        await tx.update(projects)
            .set({ status: "open" })
            .where(and(eq(projects.id, input.projectId), eq(projects.status, "ongoing")));

        return {
            ok: true as const,
            res: reopened
        };
    });
}
