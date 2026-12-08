import { db } from "@/db";
import { taskAssignments } from "../../schema";
import { and, eq, or } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type RemovalInput = Pick<
    typeof taskAssignments.$inferSelect,
    "projectId" | "taskNo" | "memberId"
>;

export async function removeFromTask(input: RemovalInput[]): Promise<WriteRes> {
    // or() with no conditions is undefined, which would delete every row
    if (input.length === 0)
        return {
            ok: true as const,
            res: []
        };

    const deleted = await db.delete(taskAssignments).where(
        or(...input.map((a) => and(
            eq(taskAssignments.projectId, a.projectId),
            eq(taskAssignments.taskNo, a.taskNo),
            eq(taskAssignments.memberId, a.memberId),
        )))
    ).returning();
    return {
        ok: true as const,
        res: deleted
    };
}
