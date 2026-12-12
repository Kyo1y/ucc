import { db } from "@/db";
import { cacheTag } from "next/cache";
import { projects, projectMembers } from "@/db/schema";
import { eq, or } from "drizzle-orm";

export async function listActiveProjects() {
    "use cache: remote";
    cacheTag("projects");

    return await db.select().from(projects).where(
        or(
            eq(projects.status, "open"), 
            eq(projects.status, "ongoing")
        )
    );
};

export async function getMemberProjectIds(memberId: string) {
    "use cache: remote";
    cacheTag(`member-projects:${memberId}`);

    return await db.select({ 
        projectId: projectMembers.projectId, 
        projectRole: projectMembers.projectRole 
    })
    .from(projectMembers)
    .where(
        eq(projectMembers.memberId, memberId)
    );
};