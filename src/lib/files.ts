import { db } from "@/db";
import { cacheTag } from "next/cache";
import { files } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getUserFiles(userId: string) {
    "use cache"
    cacheTag(`member:${userId}:uploaded-files`);

    const userFiles = await db.select({ 
        id: files.id, 
        projectId: files.projectId 
    })
    .from(files)
    .where(eq(files.uploadedBy, userId));

    return userFiles;
}

export async function listProjectFiles(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:files`);

    return await db.select().from(files).where(
        eq(files.projectId, projectId)
    );
}
