import { db } from "@/db";
import { cacheTag } from "next/cache";
import { projects, projectMembers, members } from "@/db/schema";
import { and, asc, desc, eq, isNull } from "drizzle-orm";

export async function listActiveProjects() {
    const activeProjects = (await listAllProjects()).filter((p) => p.status === "open" || p.status === "ongoing");
    return activeProjects;
};

// the projects they're on now; auth decides permissions from this
export async function getMemberProjectIds(memberId: string) {
    "use cache";
    cacheTag(`member:${memberId}:projects`);

    return await db.select({ 
        projectId: projectMembers.projectId, 
        projectRole: projectMembers.projectRole 
    })
    .from(projectMembers)
    .where(and(
        eq(projectMembers.memberId, memberId),
        isNull(projectMembers.leftAt),
    ));
};

// every project they've been on, including ones they've left; for their profile.
// Never use it for permissions
export async function getMemberProjectHistory(memberId: string) {
    "use cache";
    cacheTag(`member:${memberId}:projects`);

    return await db.select({
        projectId: projectMembers.projectId,
        projectRole: projectMembers.projectRole,
        leftAt: projectMembers.leftAt,
    })
    .from(projectMembers)
    .where(eq(projectMembers.memberId, memberId));
};

// the project's team now, with each person's contact info
export async function listProjectMembers(projectId: string) {
    "use cache";
    cacheTag(`project:${projectId}:members`);

    return await db.select({
        memberId: projectMembers.memberId,
        projectRole: projectMembers.projectRole,
        name: members.name,
        email: members.email,
        phone: members.phone,
    })
    .from(projectMembers)
    .innerJoin(members, eq(projectMembers.memberId, members.id))
    .where(and(eq(projectMembers.projectId, projectId), isNull(projectMembers.leftAt)))
    .orderBy(asc(members.name));
};

export async function listAllProjects() {
    "use cache"
    cacheTag("projects");

    return await db.select().from(projects)
    .orderBy(desc(projects.createdAt));
}

export const broken: number = "not";