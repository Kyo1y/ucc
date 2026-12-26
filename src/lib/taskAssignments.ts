import { db } from "@/db";
import { cacheTag } from "next/cache";
import { projectMembers, taskAssignments } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";

export async function listProjectTaskAssignments(projectId: string) {
    "use cache"
    cacheTag(`project:${projectId}:task-assignments`);

    const projectTaskAssignments = await db.select().from(taskAssignments)
    .where(
        eq(taskAssignments.projectId, projectId)
    );
    return projectTaskAssignments;
}

// their assignments on projects they're on now; auth decides who may edit a task from
// this, so someone who left can't change a task they once finished
export async function getAssignedTasks(userId: string) {
    "use cache"
    cacheTag(`member:${userId}:task-assignments`, `member:${userId}:projects`);

    return await db.select({
        projectId: taskAssignments.projectId,
        taskNo: taskAssignments.taskNo,
        memberId: taskAssignments.memberId,
    })
    .from(taskAssignments)
    .innerJoin(projectMembers, and(
        eq(projectMembers.projectId, taskAssignments.projectId),
        eq(projectMembers.memberId, taskAssignments.memberId),
    ))
    .where(and(
        eq(taskAssignments.memberId, userId),
        isNull(projectMembers.leftAt),
    ));
};

// every assignment they still have, on any project they've been on; for their profile.
// Never use it for permissions
export async function getAssignmentHistory(userId: string) {
    "use cache"
    cacheTag(`member:${userId}:task-assignments`);

    return await db.select().from(taskAssignments)
    .where(eq(taskAssignments.memberId, userId));
};
