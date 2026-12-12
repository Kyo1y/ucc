import { db } from "@/db";
import { cacheTag } from "next/cache";
import { files } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getUserFiles(userId: string) {
    "use cache: remote"
    cacheTag(`files:${userId}`);

    const userFiles = await db.select({ 
        id: files.id, 
        projectId: files.projectId 
    })
    .from(files)
    .where(eq(files.uploadedBy, userId));

    return userFiles;
}