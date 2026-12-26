import { db } from "@/db";
import { files, projects, sow } from "../../schema";
import { and, eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type ReopenSowInput = Pick<typeof sow.$inferSelect, "projectId">;

// res.signedFile is the removed signed copy (null if there was none): its Drive file
// to trash after commit (null for a pasted link) and who uploaded it, for their cache
export async function reopenSow(input: ReopenSowInput): Promise<WriteRes> {
    // one transaction so the SOW, its signed file and the project change together
    return db.transaction(async (tx) => {
        // lock the SOW row first, the same order updateProject uses, so the two can't deadlock;
        // the lock also stops a signed copy being attached while we reopen
        const [existing] = await tx.select({ status: sow.status, signedFileId: sow.signedFileId })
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

        // back to draft; the signed copy no longer matches what will be signed next
        const [reopened] = await tx.update(sow)
            .set({ status: "draft", signedFileId: null, signedAt: null })
            .where(eq(sow.projectId, input.projectId))
            .returning();

        // then its files row goes (after the SOW stops pointing at it, for the foreign key);
        // RETURNING hands back what the caller needs in the same statement
        let signedFile: { driveFileId: string | null; uploadedBy: string | null } | null = null;
        if (existing.signedFileId) {
            const [removed] = await tx.delete(files)
                .where(and(eq(files.projectId, input.projectId), eq(files.id, existing.signedFileId)))
                .returning({ driveFileId: files.driveFileId, uploadedBy: files.uploadedBy });
            signedFile = removed ?? null;
        }

        // an ongoing project needs a ready, signed SOW, so it goes back to open;
        // closed and completed projects keep their status
        await tx.update(projects)
            .set({ status: "open" })
            .where(and(eq(projects.id, input.projectId), eq(projects.status, "ongoing")));

        return {
            ok: true as const,
            res: { sow: reopened, signedFile }
        };
    });
}
