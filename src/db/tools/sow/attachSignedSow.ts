import { db } from "@/db";
import { files, projectSow } from "../../schema";
import { and, eq, exists, isNull, sql } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type AttachSignedSowInput = Pick<typeof projectSow.$inferSelect, "projectId">
    & { fileId: string };

export async function attachSignedSow(input: AttachSignedSowInput): Promise<WriteRes> {
    // only a ready SOW with no signed file attached, and only with a file from the same project
    const [sow] = await db.update(projectSow)
        .set({ signedFileId: input.fileId, signedAt: sql`now()` })
        .where(and(
            eq(projectSow.projectId, input.projectId),
            eq(projectSow.status, "ready"),
            isNull(projectSow.signedFileId),
            exists(db.select().from(files).where(and(
                eq(files.id, input.fileId),
                eq(files.projectId, input.projectId),
            ))),
        ))
        .returning();
    if (sow)
        return {
            ok: true as const,
            res: sow
        };

    // nothing updated: find out why
    const [existing] = await db.select({ status: projectSow.status, signedFileId: projectSow.signedFileId })
        .from(projectSow)
        .where(eq(projectSow.projectId, input.projectId));
    if (!existing)
        return {
            ok: false as const,
            res: "sow_not_found" as const
        };
    if (existing.status !== "ready")
        return {
            ok: false as const,
            res: "sow_not_ready" as const
        };
    if (existing.signedFileId)
        return {
            ok: false as const,
            res: "sow_already_signed" as const
        };
    return {
        ok: false as const,
        res: "file_not_found" as const
    };
}
