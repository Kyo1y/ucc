import { db } from "@/db";
import { cacheTag } from "next/cache";
import { checkIns } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function listProjectCheckIns(projectId: string) {
    "use cache"
    cacheTag(`project:${projectId}:check-ins`);

    const projectCheckIns = await db.select().from(checkIns)
    .where(
        eq(checkIns.projectId, projectId)
    );
    return projectCheckIns;
};