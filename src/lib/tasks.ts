import { db } from "@/db";
import { cacheTag } from "next/cache";
import { taskAssignments, tasks } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getAssignedTasks(userId: string) {
    "use cache"
    cacheTag(`tasks:${userId}`);

    const tasks = await db.select().from(taskAssignments)
    .where(
        eq(taskAssignments.memberId, userId),
    );
    return tasks;
}

export async function listProjectTasks(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:tasks`);

    return await db.select().from(tasks).where(
        eq(tasks.projectId, projectId)
    );
}
