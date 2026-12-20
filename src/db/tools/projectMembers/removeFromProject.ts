import { db } from "@/db";
import { projectMembers } from "../../schema";
import { and, eq, or } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type RemovalInput = Pick<
    typeof projectMembers.$inferSelect,
    "projectId" | "memberId"
>;

export async function removeFromProject(input: RemovalInput[]): Promise<WriteRes> {
    // or() with no conditions is undefined, which would delete every row
    if (input.length === 0)
        return {
            ok: true as const,
            res: []
        };

    // also deletes the member's task assignments in that project (cascade)
    const deleted = await db.delete(projectMembers).where(
        or(...input.map((m) => and(
            eq(projectMembers.projectId, m.projectId),
            eq(projectMembers.memberId, m.memberId),
        )))
    ).returning();
    // callers: for each deleted row, clear both member:${memberId}:projects and member:${memberId}:task-assignments,
    // because the cascade also removed that member's task assignments in the project
    return {
        ok: true as const,
        res: deleted
    };
}
