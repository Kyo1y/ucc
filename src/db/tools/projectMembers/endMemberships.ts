import { projectMembers, taskAssignments, tasks } from "../../schema";
import { and, eq, isNull, notExists, or, sql } from "drizzle-orm";
import type { Executor } from "../types/executor";

type Membership = { projectId: string; memberId: string };

// Takes people off projects without forgetting they were there: the membership gets a
// left_at, and only their assignments on tasks that aren't completed are removed. What
// they finished stays theirs. Pairs already ended are skipped. Returns the ones ended now.
// Run it inside the caller's transaction so the two writes land together
export async function endMemberships(ex: Executor, pairs: Membership[]) {
    // or() with no conditions is undefined, which would match every row
    if (pairs.length === 0) return [];

    const ended = await ex.update(projectMembers)
        .set({ leftAt: sql`now()` })
        .where(and(
            isNull(projectMembers.leftAt),
            or(...pairs.map((m) => and(eq(projectMembers.projectId, m.projectId), eq(projectMembers.memberId, m.memberId)))),
        ))
        .returning();
    if (ended.length === 0) return [];

    await ex.delete(taskAssignments).where(and(
        or(...ended.map((m) => and(eq(taskAssignments.projectId, m.projectId), eq(taskAssignments.memberId, m.memberId)))),
        notExists(
            ex.select({ one: sql`1` }).from(tasks).where(and(
                eq(tasks.projectId, taskAssignments.projectId),
                eq(tasks.taskNo, taskAssignments.taskNo),
                eq(tasks.status, "completed"),
            )),
        ),
    ));
    // callers: for each ended row, clear member:${memberId}:projects, member:${memberId}:task-assignments,
    // project:${projectId}:members and project:${projectId}:task-assignments
    return ended;
}
