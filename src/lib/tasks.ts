import { db } from "@/db";
import { cacheTag } from "next/cache";
import { taskAssignments } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getAssignedTasks(userId: string) {
    "use cache: remote"
    cacheTag(`tasks:${userId}`);

    const tasks = await db.select().from(taskAssignments)
    .where(
        eq(taskAssignments.memberId, userId),
    );
    return tasks;
}