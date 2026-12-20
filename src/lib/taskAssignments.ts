import { db } from "@/db";
import { cacheTag } from "next/cache";
import { taskAssignments } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function listProjectTaskAssignments(projectId: string) {
    "use cache"
    cacheTag(`project:${projectId}:task-assignments`);

    const projectTaskAssignments = await db.select().from(taskAssignments)
    .where(
        eq(taskAssignments.projectId, projectId)
    );
    return projectTaskAssignments;
}

export async function getAssignedTasks(userId: string) {
    "use cache"
    cacheTag(`member:${userId}:task-assignments`);

    const tasks = await db.select().from(taskAssignments)
    .where(
        eq(taskAssignments.memberId, userId),
    );
    return tasks;
};
