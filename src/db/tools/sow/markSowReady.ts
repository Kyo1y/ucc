import { db } from "@/db";
import { projectSow, sowDeliverables } from "../../schema";
import { count, eq, sql } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type MarkSowReadyInput = Pick<typeof projectSow.$inferSelect, "projectId">;

export async function markSowReady(input: MarkSowReadyInput): Promise<WriteRes> {
    // one transaction so nothing changes between the checks and the update
    return db.transaction(async (tx) => {
        // lock the row so a concurrent save waits until we're done
        const [sow] = await tx.select().from(projectSow)
            .where(eq(projectSow.projectId, input.projectId))
            .for("update");
        if (!sow)
            return { ok: false as const, res: "sow_not_found" as const };
        if (sow.status !== "draft")
            return { ok: false as const, res: "sow_not_draft" as const };

        // the SOW must be complete before it can be signed
        if (!sow.executiveManagerId)
            return { ok: false as const, res: "missing_executive_manager" as const };
        if (!sow.gaDirectorId)
            return { ok: false as const, res: "missing_ga_director" as const };
        if (!sow.executiveDirectorId)
            return { ok: false as const, res: "missing_executive_director" as const };
        if (sow.clientGoals.length === 0)
            return { ok: false as const, res: "missing_client_goals" as const };
        if (sow.studentGoals.length === 0)
            return { ok: false as const, res: "missing_student_goals" as const };

        const [{ deliverables }] = await tx.select({ deliverables: count() })
            .from(sowDeliverables)
            .where(eq(sowDeliverables.projectId, input.projectId));
        if (deliverables === 0)
            return { ok: false as const, res: "missing_deliverables" as const };

        const [ready] = await tx.update(projectSow)
            .set({ status: "ready", readyAt: sql`now()` })
            .where(eq(projectSow.projectId, input.projectId))
            .returning();
        return { ok: true as const, res: ready };
    });
}
