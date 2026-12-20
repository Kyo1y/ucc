import { db } from "@/db";
import { files, sow } from "../../../schema";
import { and, eq, exists, isNull, sql } from "drizzle-orm";
import type { WriteRes } from "../../types/writeRes";
import type { Executor } from "../../types/executor";

type AttachSignedSowInput = Pick<typeof sow.$inferSelect, "projectId">
    & { fileId: string };

// pass a tx to attach in the same transaction that created the file
export async function attachSignedSow(input: AttachSignedSowInput, conn: Executor = db): Promise<WriteRes> {
    // only a ready SOW with no signed file attached, and only with a file from the same project
    const [signed] = await conn.update(sow)
        .set({ signedFileId: input.fileId, signedAt: sql`now()` })
        .where(and(
            eq(sow.projectId, input.projectId),
            eq(sow.status, "ready"),
            isNull(sow.signedFileId),
            exists(conn.select().from(files).where(and(
                eq(files.id, input.fileId),
                eq(files.projectId, input.projectId),
            ))),
        ))
        .returning();
    if (signed)
        return {
            ok: true as const,
            res: signed
        };

    // nothing updated: find out why
    const [existing] = await conn.select({ status: sow.status, signedFileId: sow.signedFileId })
        .from(sow)
        .where(eq(sow.projectId, input.projectId));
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
