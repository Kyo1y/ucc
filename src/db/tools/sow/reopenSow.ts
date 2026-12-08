import { db } from "@/db";
import { projectSow } from "../../schema";
import { and, eq, isNull } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type ReopenSowInput = Pick<typeof projectSow.$inferSelect, "projectId">;

export async function reopenSow(input: ReopenSowInput): Promise<WriteRes> {
    // only a ready SOW that hasn't been signed can go back to draft
    const [sow] = await db.update(projectSow)
        .set({ status: "draft", readyAt: null })
        .where(and(
            eq(projectSow.projectId, input.projectId),
            eq(projectSow.status, "ready"),
            isNull(projectSow.signedAt),
        ))
        .returning();
    if (sow)
        return {
            ok: true as const,
            res: sow
        };

    // nothing updated: find out why
    const [existing] = await db.select({ status: projectSow.status, signedAt: projectSow.signedAt })
        .from(projectSow)
        .where(eq(projectSow.projectId, input.projectId));
    if (!existing)
        return {
            ok: false as const,
            res: "sow_not_found" as const
        };
    if (existing.signedAt)
        return {
            ok: false as const,
            res: "sow_signed" as const
        };
    return {
        ok: false as const,
        res: "sow_already_draft" as const
    };
}
