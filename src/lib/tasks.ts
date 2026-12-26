import { db } from "@/db";
import { cacheTag } from "next/cache";
import { tasks } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function listProjectTasks(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:tasks`);

    return await db.select().from(tasks).where(
        eq(tasks.projectId, projectId)
    );
}
